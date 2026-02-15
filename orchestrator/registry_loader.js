/**
 * registry_loader
 * Loads and validates the agent registry from YAML configuration.
 */
"use strict";

import { readFileSync } from "fs";
import { resolve } from "path";
import yaml from "js-yaml";

const REGISTRY_PATH = resolve("agents/registry.yaml");

const REQUIRED_FIELDS = [
  "id",
  "name",
  "version",
  "enabled",
  "provider",
  "model",
  "description",
  "tags",
  "prompt_file",
  "output_schema",
  "params",
  "guardrails",
];

const VALID_PROVIDERS = ["openai", "openrouter"];

function validateAgent(agent) {
  const missing = REQUIRED_FIELDS.filter((f) => !(f in agent));
  if (missing.length > 0) {
    throw new Error(
      `Agent "${agent.id || "unknown"}": missing fields: ${missing.join(", ")}`
    );
  }

  if (!VALID_PROVIDERS.includes(agent.provider)) {
    throw new Error(
      `Agent "${agent.id}": invalid provider "${agent.provider}". Must be one of: ${VALID_PROVIDERS.join(", ")}`
    );
  }

  if (typeof agent.enabled !== "boolean") {
    throw new Error(`Agent "${agent.id}": "enabled" must be a boolean`);
  }

  return agent;
}

function loadRegistry() {
  const raw = readFileSync(REGISTRY_PATH, "utf-8");
  const data = yaml.load(raw);

  if (!data || !Array.isArray(data.agents)) {
    throw new Error("Invalid registry: must have an agents array");
  }

  const agents = data.agents.map(validateAgent);

  const agentMap = new Map();
  for (const agent of agents) {
    if (agentMap.has(agent.id)) {
      throw new Error(`Duplicate agent id: "${agent.id}"`);
    }
    agentMap.set(agent.id, agent);
  }

  return agentMap;
}

function getAgent(agentMap, agentId) {
  const agent = agentMap.get(agentId);
  if (!agent) {
    throw new Error(`Agent not found: "${agentId}"`);
  }
  if (!agent.enabled) {
    throw new Error(`Agent is disabled: "${agentId}"`);
  }
  return agent;
}

export { loadRegistry, getAgent };
