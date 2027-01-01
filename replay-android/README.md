# Luna Replay internal Android preview
Independent test package; not store-ready, not a prediction system.
- Offline assets only; no INTERNET, billing, cloud or storage permission.
- Two fictional demos plus explicit one-day UTF-8 CSV/TSV events.
- Exact header: Time,Case,Event,Source,BankDelta,Currency,Review,Note. Time HH:mm, signed bank amount, single supported ISO currency, review flag 0/1 supplied by user. Max 200 rows; explicit confirm; bank net sum does not independently establish transaction identity or completeness.
- Replay from sorted times, preserving CSV source row numbers. Manual scenario is a stated hypothetical amount and premise; does not change evidence or confirm payment.
- Short synthesized tones (three signals) are off on launch; user must enable. No background notification or music.
- Native file picker and export use Android Storage Access Framework; no cloud sync or persistent imported data. Use fictional data first. Internal APK uses ephemeral debug signing and is not the permanent distribution variant.
