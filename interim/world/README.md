# How this packet is split

`world.yaml` is the world Sim Hours loads. Its id is `software/qabi-copperline-8b26`, domain `software`. `WORLD.md` and `policy/POLICY.md` are the same platform in prose, including who owns each system.

Each scenario folder has the design notes and the files Import & check loads:

- `brief.md` names the catalog fault that stands in for the design note, and what is scored.
- `public.md` is the incident as it first appears, plus where the trace sits.
- `trace.jsonl` is that trace. One JSON object per line. It is public evidence. It is not the root-cause writeup.
- `sealed.md` is the design-note answer key.
- `scenario.yaml`, `sealed.yaml`, and `rubric.yaml` are the admitted format. `world.yaml` in the folder is a link to the world, so the local checker can resolve components.

The engine result is in `interim/ADMISSION.md`. The project page admitted the world and all three scenarios, and the scenarios are submitted.
