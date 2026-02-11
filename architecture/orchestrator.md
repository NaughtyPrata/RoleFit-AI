# Orchestrator Design

## Purpose
The orchestrator coordinates all agents and manages the CV generation pipeline.

## Data Passing Strategy
**Recommendation: Database + Filesystem Hybrid**

### Why?
- Structured data (JSON) → Database (SQLite)
- Large files (PPTX, images) → Filesystem
- Evidence anchors need queryable storage → Database
- Agents can run async and poll for results

### Flow

```
User uploads PPTX + JD
    ↓
Orchestrator creates job record in DB
    ↓
[Agent: slide_transcriber] reads PPTX from filesystem
    ↓ writes transcription JSON to DB
[Agent: profile_builder] reads all slide transcriptions from DB
    ↓ writes master_profile JSON to DB
[Agent: jd_parser] reads JD text from request
    ↓ writes jd_parse JSON to DB
[Agent: fit_planner] reads master_profile + jd_parse from DB
    ↓ writes fit_plan JSON to DB
[Agent: cv_rewriter] reads master_profile + jd_parse + fit_plan from DB
    ↓ writes variant JSON to DB
    ↓
Orchestrator returns variant_id to frontend
```

### Agent Interface Pattern

Every agent follows this contract:

```javascript
// agents/base_agent.js
async function executeAgent(agentId, inputData) {
  const agent = getAgentFromRegistry(agentId);
  const prompt = loadPrompt(agent.prompt_file);
  const response = await callLLM(agent.provider, agent.model, prompt, inputData);
  return validateOutput(response, agent.output_schema);
}
```

### Orchestrator API

```javascript
// orchestrator/pipeline.js
async function runExtractionPipeline(pptxPath) {
  // Step 1: Extract slides
  const slideIds = await extractSlides(pptxPath);
  
  // Step 2: Transcribe each slide (parallel)
  const transcriptions = await Promise.all(
    slideIds.map(id => executeAgent('slide_transcriber', { slide_id: id }))
  );
  
  // Step 3: Build master profile
  const masterProfile = await executeAgent('profile_builder', { 
    transcriptions 
  });
  
  return masterProfile.id;
}

async function runTailoringPipeline(masterProfileId, jdText) {
  // Step 1: Parse JD
  const jdParse = await executeAgent('jd_parser', { jd_text: jdText });
  
  // Step 2: Create fit plan
  const masterProfile = await db.getMasterProfile(masterProfileId);
  const fitPlan = await executeAgent('fit_planner', { 
    master_profile: masterProfile,
    jd_parse: jdParse 
  });
  
  // Step 3: Rewrite CV
  const variant = await executeAgent('cv_rewriter', {
    master_profile: masterProfile,
    jd_parse: jdParse,
    fit_plan: fitPlan
  });
  
  return variant.id;
}
```

## Directory Structure

```
orchestrator/
  ├── pipeline.js        # Main orchestration logic
  ├── agent_executor.js  # Generic agent caller
  └── registry_loader.js # Load and validate registry
```

## Error Handling

- If any agent fails, log error and return partial state
- Store agent execution logs in DB for debugging
- Allow manual retry of failed steps via API
