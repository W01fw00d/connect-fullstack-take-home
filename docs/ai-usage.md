# AI usage in this challenge

AI agent tools were used in most steps of the software development lifecycle to guide the output using specific skills:

## Agnostic

- Planning
  `/grill-with-docs`: Starts a discussion between a human and an AI agent that produces an ADR.
  `/to-spec`: Creates a main GitHub issue containing the specifications for each challenge task.
  `/to-tickets`: Creates atomic tickets (sub-issues) that can be implemented individually

- Implementation
  `/implement`: Implements a given ticket.
  `/code-review`: Performs a critical review of the current branch.

## Tests

- https://github.com/affaan-m/ecc --skill springboot-tdd

- https://github.com/antfu/skills --skill vitest
- https://github.com/itechmeat/llm-code --skill react-testing-library

## BE

- https://github.com/github/awesome-copilot --skill
  java-springboot
  sql-optimization
  sql-code-review

## FE

- https://github.com/googlechrome/modern-web-guidance --skill modern-web-guidance
- https://github.com/addyosmani/web-quality-skills --skill accessibility

- https://github.com/deckardger/tanstack-agent-skills --skill tanstack-query-best-practices

## Skills source

https://www.skills.sh/

## Platforms

- Github Copilot
- Junie (JetBrains)
- `CodeRabbit`: used in GitHub PRs for AI assisted code review. It also generates fixes.
