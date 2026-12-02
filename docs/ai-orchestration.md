# AI orchestration

1. User question
2. Intent detection
3. Parameter extraction (period, merchant, delay)
4. Approved backend tool
5. Deterministic calculation
6. Structured Pydantic-like JSON
7. Explanation that restates the tool result

The LLM provider layer is stubbed (`AI_PROVIDER=none`). Keyword routing still executes the same tools so answers stay grounded.
