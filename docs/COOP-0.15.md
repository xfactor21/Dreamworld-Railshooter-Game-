# Dreamworld 0.15 — Online Coop (same kart)

Two phones, internet, 6-letter join code. Transport: WebRTC data channel
(PeerJS cloud broker for signaling only — gameplay is peer-to-peer, no
server to spin down, free). Host (P1) is authoritative for progress,
shared HP, shared Chaos Coins, and enemy HP/alive (10 Hz state sync).

## Roles
- **P1 (host):** front seat, xFactor gun. Aim selectable in coop:
  - 🎯 Auto-aim: tap anywhere, locks nearest living enemy ahead.
  - 👆 Manual aim: tap the enemy (classic tap-to-shoot, no autofire).
- **P2 (guest):** back seat of the SAME kart (visible second rider +
  mortar mount). Unlocks the **Heartbreaker Mortar** 💔 — coop-P2-only:
  2.4s reload, slow shell, 120 damage center with AoE splash falloff
  (radius ~9). Built for clustered Knights and chunking the Queen;
  useless solo/by design unavailable outside coop P2.

## Flow
Host taps "Host — get code", shares 6-letter code. P2 enters code,
"Join as P2". Host picks aim mode, presses BEGIN THE NIGHT (COOP);
P2 auto-starts. Disconnect: solo continues, shared HP/coins kept.

## Honest limits
- PeerJS public broker + public STUN: most home/mobile networks work;
  strict NAT/CGNAT pairs may fail to connect (no TURN relay paid).
  A Render WebSocket relay (dreamfall-mp pattern) is the upgrade path
  if real-world pairs fail — protocol messages already transport-shaped.
- Not yet playtested on two physical phones — Chris verdict owed.
