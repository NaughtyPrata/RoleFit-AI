## prompts/

All prompts live here. Every AI-related function must have a corresponding prompt file
sharing its name.

### Format Rules

1. Use Claude-style pseudo-XML tags for prompt content: `<tag>prompt</tag>`
2. Keep prompts clean, structured, and well-organized
3. For static, linear instructions, plain XML tags are sufficient
4. For branching, loops, or reusable logic, use pseudo-lang blocks

### XML Tag Structure

XML tags hold prompt content — the "what to say or do".
```
<tag_name>
- Prompt instructions here
</tag_name>
```

### Pseudo-Lang Rules

Pseudo-lang controls flow — the "when and how".

#### Syntax

- `func name { }` — define a reusable block
- `if / else if / else` — conditional branching
- `say "text"` — static AI response
- `activate <tag_name>` — hand off to an XML prompt block
- Custom helpers are allowed (e.g., `is_question()`) — name them descriptively

#### Relationship with XML Tags

- XML tags hold the prompt content
- Pseudo-lang controls the flow
- Pseudo-lang calls XML tags via `activate`, not the reverse

#### Structure
```
func function_name {
  if condition {
    action
  }
  else if condition {
    action
  }
  else {
    default action
  }
}
```

### Example

<greetings>
- Activate greetings() on first interaction with the user
</greetings>
```
func greetings {
  if user == "hi" {
    say "Hi there friend"
  }
  else if user == "hello" {
    say "Oh hello there"
  }
  else if is_question(user) {
    activate <fallback_prompt>
  }
  else {
    say "Good day"
  }
}
```

<fallback_prompt>
- Ask the user: "What do you need?"
</fallback_prompt>