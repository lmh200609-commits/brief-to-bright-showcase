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
- All AI calls go through the single server route /api/ai (src/lib/ai/ai.server.ts) with a `mode` switch; keeps prompts and keys server-side.
- Learner progress is stored in localStorage (src/lib/store.ts) — demo MVP, no login.
- Voice assistant (src/components/VoiceAssistant.tsx) uses /api/ai mode "assistant" returning {reply, actions}; actions map to routes in src/lib/assistant-actions.ts, and speech goes through the swappable VoiceProvider (src/lib/voice/provider.ts) so a Doubao realtime provider can replace the browser one.
