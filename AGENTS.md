<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
# AGENTS
- Textbook lives in src/content/textbook.md and is parsed at build time by src/lib/textbook.ts (chapters split on "## 第N章"); keep content edits in the markdown.
- All AI calls go through the single server route /api/ai (src/lib/ai/ai.server.ts) with a `mode` switch; DeepSeek (src/lib/ai/deepseek.server.ts, DEEPSEEK_API_KEY) is used when its key is set, using json_object output validated by the same zod contracts; Lovable AI Gateway is the fallback.

- Voice assistant uses the persistent useDoubaoVoice controller with Doubao duplex speech through a same-origin server relay; platform tool calls use existing /api/ai assistant actions so navigation and exercise-preservation rules remain centralized. Other AI modes and roleplay narration remain unchanged.
- Doubao credentials stay in server-only environment reads; preview uses a Vite WebSocket adapter and production dispatches the native Worker upgrade before SSR, keeping transport open across panel visibility and page navigation.
- Training definitions and grading are centralized in src/lib/training.ts; certification-specific assessment records remain separate from ordinary practice so unrelated scores cannot unlock a badge.
- Quiz answer models and checking live in src/lib/assessment.ts; ordering answers are index permutations, not scalar choices.
- AI request/output contracts live in src/lib/ai/schemas.ts and use strict structured output; the server validates generated questions and calculates rubric totals rather than trusting model arithmetic.
- The three dedicated trade-tool routes share src/components/TradeTool.tsx; drafts and source-stamped reports persist across navigation and cannot be transferred as current results after edits.
- Floating assistant placement uses src/hooks/use-floating-panel.ts with separate expanded/collapsed positions and viewport clamping; pointer and keyboard movement stay independent of voice and AI behavior.
- Voice session lifecycle lives in src/lib/voice/session.ts independently of panel visibility; silence resumes listening, final transcripts execute once, and disabling continuous mode cancels pending listening.
- Page voice uses src/lib/voice/media.ts to borrow audio devices without disabling continuous mode; idle page cleanup cannot cancel assistant speech.
- The quiz page publishes its live phase and answer-free questions through src/lib/quiz-session.ts; assistant navigation preserves an existing or loading quiz unless a fresh set is explicitly requested.
- Roleplay publishes current scenario, persona, phase and transcript through src/lib/roleplay-session.ts; repeated continuation preserves the current session and automatic starts wait for selected settings.
- User-started checks and grading share keyed pending promises in src/lib/pending-task.ts across page revisits; deduplication never alters previously completed results.
- Assistant focus instructions are shared by voice and text; page commands register with src/lib/assistant-page.ts and invoke actual quiz/roleplay handlers, while trade analysis uses src/lib/run-trade-tool.ts for identical validation and deduplication from voice and manual controls.
- Accounts are phone+password: the phone maps to an internal login address (src/lib/auth-phone.ts) with auto-confirm; AppShell gates the whole app client-side, while /api/ai and the Doubao relay verify the access token server-side (src/lib/auth.server.ts) to protect paid APIs.
- Learner progress is cached per user in localStorage and synced to learning_records (RLS own-row; admins read all via has_role); the first registered account becomes admin by trigger.
