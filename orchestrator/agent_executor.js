/**
 * agent_executor
 * Executes AI agents via OpenAI and OpenRouter APIs with schema validation and constraint retries.
 */
"use strict";

import { readFileSync } from "fs";
import { resolve } from "path";
import OpenAI from "openai";
import axios from "axios";
import { jsonrepair } from "jsonrepair";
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
  const provider = agent.params?.hardware_provider || "default";
  const inputChars = inputData.image_base64
    ? "(image)"
    : JSON.stringify(inputData).length;
  console.log(
    `[OpenRouter] ${agent.id} → ${agent.model} (${provider}) | input: ${inputChars} chars | waiting for response...`
  );
  const start = Date.now();
  const heartbeat = setInterval(() => {
    const elapsed = Math.round((Date.now() - start) / 1000);
    console.log(`[OpenRouter] ${agent.id} still waiting... ${elapsed}s`);
  }, 15000);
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
                  {
                    type: "text",
                    text: `Slide number: ${inputData.slide_number}`,
                  },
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
        ...(agent.params.hardware_provider && {
          provider: { order: [agent.params.hardware_provider] },
        }),
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:5678",
          "X-Title": "RoleFit AI",
        },
      }
    );
  } catch (err) {
    clearInterval(heartbeat);
    const detail = err.response?.data || err.message;
    console.error(
      `[OpenRouter] ${agent.id} error:`,
      JSON.stringify(detail, null, 2)
    );
    throw new Error(
      `OpenRouter call failed for ${agent.id}: ${JSON.stringify(detail)}`
    );
  }
  clearInterval(heartbeat);

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  const content = response.data.choices[0].message.content;
  console.log(
    `[OpenRouter] ${agent.id} ← ${content.length} chars in ${elapsed}s`
  );
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error(
      `[OpenRouter] ${agent.id} raw response:`,
      content.substring(0, 500)
    );
    throw new Error("OpenRouter response did not contain valid JSON");
  }
  try {
    return JSON.parse(jsonMatch[0]);
  } catch (parseErr) {
    try {
      const repaired = jsonrepair(jsonMatch[0]);
      return JSON.parse(repaired);
    } catch (repairErr) {
      console.error(
        `[OpenRouter] ${agent.id} JSON parse failed. First 500 chars:`,
        jsonMatch[0].substring(0, 500)
      );
      throw parseErr;
    }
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
        violations.push(
          `${path}: currently ${val.length} chars, minimum is ${rule.minLength}. ADD ${rule.minLength - val.length} more characters.`
        );
      }
      if (rule.maxLength && val.length > rule.maxLength) {
        violations.push(
          `${path}: currently ${val.length} chars, maximum is ${rule.maxLength}. CUT ${val.length - rule.maxLength} characters (about ${Math.ceil((val.length - rule.maxLength) / 5)} words).`
        );
      }
    }
    if (Array.isArray(val)) {
      if (rule.minItems && val.length < rule.minItems) {
        violations.push(
          `${path}: ${val.length} items, need min ${rule.minItems}`
        );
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

  const skipRetries = agent.id === "cv_rewriter";
  while (!skipRetries && violations.length > 0 && attempt < MAX_RETRIES) {
    attempt++;
    const report = violations.map((v) => `  FAIL: ${v}`).join("\n");
    console.warn(
      `[${agent.id}] Attempt ${attempt} constraint violations:\n${report}`
    );
    console.log(`[${agent.id}] Retrying (${attempt}/${MAX_RETRIES})...`);

    const fixPrompt = `${prompt}\n\n<constraint_violations>\nYour previous output had these violations. Fix ALL of them:\n${report}\n\nFor OVER violations: shorten the text by removing filler words, adjectives, or redundant phrases until it fits. Count characters carefully.\nFor UNDER violations: expand the text with more specific details, evidence, or outcomes until it meets the minimum.\n\nReturn the full corrected JSON. Do not explain, only output JSON.\n</constraint_violations>`;

    const prevInput = { ...inputData, previous_output: validated };
    output = await callLLM(agent, fixPrompt, prevInput);
    validated = validateOutput(output, agent.output_schema);
    violations = checkConstraints(validated, schema);
  }

  if (violations.length > 0 && !skipRetries) {
    console.warn(
      `[${agent.id}] Still has violations after ${MAX_RETRIES} retries:\n${violations.map((v) => `  ${v}`).join("\n")}`
    );
  } else if (violations.length > 0 && skipRetries) {
    console.log(
      `[${agent.id}] ${violations.length} violation(s) — will be fixed by field-fixer`
    );
  } else if (attempt > 0) {
    console.log(
      `[${agent.id}] All constraints passed after ${attempt} retry(s)`
    );
  }

  const duration = Date.now() - startTime;
  console.log(
    `[${agent.id}] completed in ${duration}ms (model: ${agent.model})`
  );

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

const GROQ_MODEL = "meta-llama/llama-3.3-70b-instruct";
const FIELD_FIX_MAX_ATTEMPTS = 10;

async function fixTextField(tag, text, minLength, maxLength) {
  const tooLong = maxLength !== Infinity && text.length > maxLength;
  const tooShort = minLength > 0 && text.length < minLength;
  if (!tooLong && !tooShort) return text;

  let current = text;

  for (let i = 0; i < FIELD_FIX_MAX_ATTEMPTS; i++) {
    const over = maxLength !== Infinity && current.length > maxLength;
    const under = current.length < minLength;
    const diff = over ? current.length - maxLength : minLength - current.length;
    const direction = over ? "SHORTEN" : "EXPAND";
    const target = over ? maxLength : minLength;
    const ceiling = maxLength !== Infinity ? maxLength : target + 50;

    console.log(
      `${tag} Attempt ${i + 1}: ${current.length} chars (${direction} by ${diff} to reach ${over ? `≤${maxLength}` : `≥${minLength}`})`
    );

    const sysPrompt = over
      ? `You are a precise text editor. The text is ${current.length} characters — ${diff} over the limit of ${maxLength}. Remove exactly ~${diff} characters of filler words or redundant phrases. Allowed range: ${minLength}-${maxLength}. Do NOT rewrite from scratch. Keep original structure. End with a complete sentence. Return ONLY valid JSON: {"text": "..."}. No markdown.`
      : `You are a precise text editor. The text is ${current.length} characters — ${diff} under the minimum of ${minLength}. Add exactly ~${diff} characters of specific details or evidence. Allowed range: ${minLength}-${ceiling}. Do NOT rewrite from scratch. Keep professional tone. Return ONLY valid JSON: {"text": "..."}. No markdown.`;

    try {
      const response = await axios.post(
        `${OPENROUTER_BASE_URL}/chat/completions`,
        {
          model: GROQ_MODEL,
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: current },
          ],
          temperature: 0.3,
          max_tokens: 1000,
          provider: { order: ["groq"] },
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:5678",
            "X-Title": "RoleFit AI",
          },
        }
      );

      const raw = response.data.choices[0].message.content;
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) continue;
      const parsed = JSON.parse(jsonMatch[0]);
      const newText = parsed.text || parsed.shortened || parsed.expanded;
      if (typeof newText !== "string") continue;

      current = newText;

      const inRange =
        (maxLength === Infinity || current.length <= maxLength) &&
        current.length >= minLength;
      if (inRange) {
        console.log(
          `${tag} PASS at attempt ${i + 1}: ${text.length} → ${current.length} chars`
        );
        return current;
      }
    } catch (err) {
      console.warn(`${tag} Attempt ${i + 1} error:`, err.message);
    }
  }

  console.warn(
    `${tag} GAVE UP after ${FIELD_FIX_MAX_ATTEMPTS} attempts: ${text.length} → ${current.length} chars`
  );
  return current;
}

async function fixOverflowFields(output, schema) {
  const result = { ...output };
  const tasks = [];

  const descRule = schema.properties?.description;
  if (descRule && typeof result.description === "string") {
    const len = result.description.length;
    const min = descRule.minLength || 0;
    const max = descRule.maxLength || Infinity;
    if ((min > 0 && len < min) || (max !== Infinity && len > max)) {
      tasks.push({
        field: "description",
        tag: "[groq-description]",
        text: result.description,
        min,
        max,
      });
    }
  }

  const narRule = schema.properties?.competencies?.properties?.narrative;
  if (narRule && result.competencies?.narrative) {
    const len = result.competencies.narrative.length;
    const min = narRule.minLength || 0;
    const max = narRule.maxLength || Infinity;
    if ((min > 0 && len < min) || (max !== Infinity && len > max)) {
      tasks.push({
        field: "narrative",
        tag: "[groq-narrative]",
        text: result.competencies.narrative,
        min,
        max,
      });
    }
  }

  if (Array.isArray(result.projects)) {
    const projSchema = schema.properties?.projects?.items;
    const descProjRule = projSchema?.properties?.description;
    if (descProjRule) {
      const minLen = descProjRule.minLength || 0;
      const maxLen = descProjRule.maxLength || Infinity;
      result.projects = result.projects.map((p) => ({ ...p }));
      result.projects.forEach((p, i) => {
        if (p.title === "NONE" || p.description === "NONE") return;
        const len = p.description.length;
        if (
          (minLen > 0 && len < minLen) ||
          (maxLen !== Infinity && len > maxLen)
        ) {
          tasks.push({
            field: `project-${i}`,
            tag: `[groq-project-${i}]`,
            text: p.description,
            min: minLen,
            max: maxLen,
          });
        }
      });
    }
  }

  if (tasks.length === 0) {
    console.log("[groq] All fields within range");
    return result;
  }

  console.log(
    `[groq] Fixing ${tasks.length} field(s) in parallel: ${tasks.map((t) => t.field).join(", ")}`
  );
  const fixed = await Promise.all(
    tasks.map((t) => fixTextField(t.tag, t.text, t.min, t.max))
  );

  fixed.forEach((newText, i) => {
    const t = tasks[i];
    if (t.field === "description") {
      result.description = newText;
    } else if (t.field === "narrative") {
      result.competencies = { ...result.competencies, narrative: newText };
    } else if (t.field.startsWith("project-")) {
      const idx = parseInt(t.field.split("-")[1], 10);
      result.projects[idx].description = newText;
    }
  });

  return result;
}

export {
  executeAgent,
  loadPrompt,
  loadSchema,
  validateOutput,
  fixOverflowFields,
  checkConstraints,
};
