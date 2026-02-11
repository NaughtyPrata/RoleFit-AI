"use strict";

import { readFileSync } from "fs";
import { resolve } from "path";
import OpenAI from "openai";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

// Agent: agent_executor
// Called from: orchestrator/pipeline.js
const openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

function loadPrompt(promptFile, schemaFile) {
  const fullPath = resolve(promptFile);
  let prompt = readFileSync(fullPath, "utf-8");

  if (schemaFile) {
    const schema = readFileSync(resolve(schemaFile), "utf-8");
    prompt += `\n\n<json_schema>\n${schema}\n</json_schema>\n\nYou MUST return valid JSON matching the schema above. No markdown, no explanation, only the JSON object.`;
  }

  return prompt;
}

function loadSchema(schemaFile) {
  const fullPath = resolve(schemaFile);
  return JSON.parse(readFileSync(fullPath, "utf-8"));
}

async function callOpenAI(agent, prompt, inputData) {
  const isNewModel = /^(o1|o3|o4|gpt-5)/.test(agent.model);
  const sysRole = isNewModel ? "developer" : "system";
  const messages = [{ role: sysRole, content: prompt }];

  if (inputData.image_base64) {
    messages.push({
      role: "user",
      content: [
        {
          type: "text",
          text: `Slide number: ${inputData.slide_number}`,
        },
        {
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${inputData.image_base64}`,
            detail: "high",
          },
        },
      ],
    });
  } else {
    messages.push({
      role: "user",
      content: JSON.stringify(inputData),
    });
  }

  const params = {
    model: agent.model,
    messages,
    response_format: { type: "json_object" },
  };
  if (isNewModel) {
    params.max_completion_tokens = agent.params.max_tokens;
  } else {
    params.temperature = agent.params.temperature;
    params.max_tokens = agent.params.max_tokens;
  }
  const response = await openaiClient.chat.completions.create(params);

  return JSON.parse(response.choices[0].message.content);
}

async function callOpenRouter(agent, prompt, inputData) {
  // Agent: profile_builder | Model: anthropic/claude-sonnet-4-20250514 | Called from: agent_executor.js
  let response;
  try {
    response = await axios.post(
      `${OPENROUTER_BASE_URL}/chat/completions`,
      {
        model: agent.model,
        messages: [
          { role: "system", content: prompt },
          inputData.image_base64
            ? {
                role: "user",
                content: [
                  { type: "text", text: `Slide number: ${inputData.slide_number}` },
                  {
                    type: "image_url",
                    image_url: {
                      url: `data:image/jpeg;base64,${inputData.image_base64}`,
                    },
                  },
                ],
              }
            : { role: "user", content: JSON.stringify(inputData) },
        ],
        temperature: agent.params.temperature,
        max_tokens: agent.params.max_tokens,
        ...(agent.params.hardware_provider && { provider: { order: [agent.params.hardware_provider] } }),
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:5678",
          "X-Title": "CV Generator",
        },
      }
    );
  } catch (err) {
    const detail = err.response?.data || err.message;
    console.error(`[OpenRouter] ${agent.id} error:`, JSON.stringify(detail, null, 2));
    throw new Error(`OpenRouter call failed for ${agent.id}: ${JSON.stringify(detail)}`);
  }

  const content = response.data.choices[0].message.content;
  console.log(`[OpenRouter] ${agent.id} raw response length: ${content.length}`);
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error(`[OpenRouter] ${agent.id} raw response:`, content.substring(0, 500));
    throw new Error("OpenRouter response did not contain valid JSON");
  }
  try {
    return JSON.parse(jsonMatch[0]);
  } catch (parseErr) {
    console.error(`[OpenRouter] ${agent.id} JSON parse failed. First 500 chars:`, jsonMatch[0].substring(0, 500));
    throw parseErr;
  }
}

function clampBbox(bbox) {
  if (!bbox) return bbox;
  return {
    x: Math.min(1, Math.max(0, bbox.x)),
    y: Math.min(1, Math.max(0, bbox.y)),
    w: Math.min(1, Math.max(0, bbox.w)),
    h: Math.min(1, Math.max(0, bbox.h)),
  };
}

function sanitizeBboxes(output) {
  if (Array.isArray(output.blocks)) {
    output.blocks = output.blocks.map((block) => ({
      ...block,
      bbox: clampBbox(block.bbox),
    }));
  }
  if (Array.isArray(output.evidence_index)) {
    output.evidence_index = output.evidence_index.map((anchor) => ({
      ...anchor,
      bbox: clampBbox(anchor.bbox),
    }));
  }
  return output;
}

function checkConstraints(output, schema, prefix = "") {
  const violations = [];
  const props = schema.properties || {};
  for (const [key, rule] of Object.entries(props)) {
    const val = output[key];
    const path = prefix ? `${prefix}.${key}` : key;
    if (val === undefined) continue;

    if (typeof val === "string") {
      if (rule.minLength && val.length < rule.minLength) {
        violations.push(`${path}: currently ${val.length} chars, minimum is ${rule.minLength}. ADD ${rule.minLength - val.length} more characters.`);
      }
      if (rule.maxLength && val.length > rule.maxLength) {
        violations.push(`${path}: currently ${val.length} chars, maximum is ${rule.maxLength}. CUT ${val.length - rule.maxLength} characters (about ${Math.ceil((val.length - rule.maxLength) / 5)} words).`);
      }
    }
    if (Array.isArray(val)) {
      if (rule.minItems && val.length < rule.minItems) {
        violations.push(`${path}: ${val.length} items, need min ${rule.minItems}`);
      }
      if (rule.maxItems && val.length > rule.maxItems) {
        violations.push(`${path}: ${val.length} items, max ${rule.maxItems}`);
      }
      if (rule.items?.properties) {
        val.forEach((item, i) => {
          if (item.title === "NONE" || item.description === "NONE") return;
          const nested = checkConstraints(item, rule.items, `${path}[${i}]`);
          violations.push(...nested);
        });
      }
    }
    if (typeof val === "object" && !Array.isArray(val) && rule.properties) {
      const nested = checkConstraints(val, rule, path);
      violations.push(...nested);
    }
  }
  return violations;
}

function validateOutput(output, schemaFile) {
  const schema = loadSchema(schemaFile);
  const requiredKeys = schema.required || [];
  const missing = requiredKeys.filter((k) => !(k in output));

  if (missing.length > 0) {
    throw new Error(
      `Schema validation failed for ${schemaFile}: missing keys: ${missing.join(", ")}`
    );
  }

  return sanitizeBboxes(output);
}

const MAX_RETRIES = 4;

async function callLLM(agent, prompt, inputData) {
  if (agent.provider === "openai") {
    return callOpenAI(agent, prompt, inputData);
  } else if (agent.provider === "openrouter") {
    return callOpenRouter(agent, prompt, inputData);
  }
  throw new Error(`Unknown provider: ${agent.provider}`);
}

async function executeAgent(agent, inputData) {
  const startTime = Date.now();
  const prompt = loadPrompt(agent.prompt_file, agent.output_schema);
  const schema = loadSchema(agent.output_schema);

  let output = await callLLM(agent, prompt, inputData);
  let validated = validateOutput(output, agent.output_schema);

  let violations = checkConstraints(validated, schema);
  let attempt = 0;

  while (violations.length > 0 && attempt < MAX_RETRIES) {
    attempt++;
    const report = violations.map((v) => `  FAIL: ${v}`).join("\n");
    console.warn(`[${agent.id}] Attempt ${attempt} constraint violations:\n${report}`);
    console.log(`[${agent.id}] Retrying (${attempt}/${MAX_RETRIES})...`);

    const fixPrompt = `${prompt}\n\n<constraint_violations>\nYour previous output had these violations. Fix ALL of them:\n${report}\n\nFor OVER violations: shorten the text by removing filler words, adjectives, or redundant phrases until it fits. Count characters carefully.\nFor UNDER violations: expand the text with more specific details, evidence, or outcomes until it meets the minimum.\n\nReturn the full corrected JSON. Do not explain, only output JSON.\n</constraint_violations>`;

    const prevInput = { ...inputData, previous_output: validated };
    output = await callLLM(agent, fixPrompt, prevInput);
    validated = validateOutput(output, agent.output_schema);
    violations = checkConstraints(validated, schema);
  }

  if (violations.length > 0) {
    console.warn(`[${agent.id}] Still has violations after ${MAX_RETRIES} retries:\n${violations.map((v) => `  ${v}`).join("\n")}`);
  } else if (attempt > 0) {
    console.log(`[${agent.id}] All constraints passed after ${attempt} retry(s)`);
  }

  const duration = Date.now() - startTime;
  console.log(`[${agent.id}] completed in ${duration}ms (model: ${agent.model})`);

  return {
    data: validated,
    meta: {
      agent_id: agent.id,
      model: agent.model,
      provider: agent.provider,
      duration_ms: duration,
      retries: attempt,
    },
  };
}

export { executeAgent, loadPrompt, loadSchema, validateOutput };
