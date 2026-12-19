---
name: independent-review
description: Get an unbiased second opinion on a diff from a sub-agent that has not seen the conversation. Use for risky changes (auth, payments, tenancy records, migrations) or when the user asks for a review.
---

# Independent review

The reviewer should judge the diff, not my reasoning, so it starts cold.

1. Commit or stage the change, then collect only: the goal in one or two sentences, the measurable done criteria, and the branch or diff range.
2. Start one fresh general-purpose sub-agent with just that and an instruction to run `/code-review` on the range. Do not pass my plan, my explanation of the fix, or conversation history.
3. For each finding, either fix it and re-run `verify-change`, or state why it is wrong with evidence from the code.
