/**
 * A direct WebRTC data link between the big screen and one phone, for games that move too much for
 * Supabase Broadcast (100 messages a second for the whole project). The offer and answer travel over
 * the phone's own Broadcast channel as one `sig` message each (the candidates are gathered first, so
 * there is no stream of candidate messages). Unordered and unreliable: a late frame is a useless frame.
 * If the link never opens (strict networks), the game falls back to slow Broadcast messages.
 */

const ICE: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
const GATHER_MS = 1800;

export interface Sig {
  sdp: RTCSessionDescriptionInit;
}

export const cleanSig = (v: unknown): Sig | null => {
  const o = v as { sdp?: { type?: unknown; sdp?: unknown } } | null;
  if (!o?.sdp || (o.sdp.type !== 'offer' && o.sdp.type !== 'answer') || typeof o.sdp.sdp !== 'string') return null;
  if (o.sdp.sdp.length > 20_000) return null;
  return { sdp: { type: o.sdp.type, sdp: o.sdp.sdp } };
};

function gathered(pc: RTCPeerConnection) {
  return new Promise<void>((done) => {
    if (pc.iceGatheringState === 'complete') return done();
    const t = setTimeout(done, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(t);
        done();
      }
    });
  });
}

export interface Link {
  send(text: string): boolean;
  readonly open: boolean;
  close(): void;
}

function wrap(pc: RTCPeerConnection, get: () => RTCDataChannel | null): Link {
  return {
    send(text) {
      const dc = get();
      if (!dc || dc.readyState !== 'open') return false;
      // Do not let a slow phone pile up frames.
      if (dc.bufferedAmount > 64_000) return true;
      try {
        dc.send(text);
        return true;
      } catch {
        return false;
      }
    },
    get open() {
      return get()?.readyState === 'open';
    },
    close() {
      try {
        get()?.close();
        pc.close();
      } catch {
        // Already gone.
      }
    },
  };
}

/** The phone side: makes the offer. `signal` sends it to the big screen; feed the answer to `answer`. */
export function phonePeer(
  signal: (s: Sig) => void,
  onMessage: (text: string) => void,
  onOpen: (open: boolean) => void,
) {
  if (typeof RTCPeerConnection === 'undefined') return null;
  const pc = new RTCPeerConnection({ iceServers: ICE });
  const dc = pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 });
  dc.onmessage = (e) => typeof e.data === 'string' && onMessage(e.data);
  dc.onopen = () => onOpen(true);
  dc.onclose = () => onOpen(false);
  void (async () => {
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      if (pc.localDescription) signal({ sdp: pc.localDescription.toJSON() });
    } catch {
      onOpen(false);
    }
  })();
  const link = wrap(pc, () => dc);
  return {
    ...link,
    get open() {
      return dc.readyState === 'open';
    },
    async answer(s: Sig) {
      if (s.sdp.type !== 'answer' || pc.signalingState !== 'have-local-offer') return;
      try {
        await pc.setRemoteDescription(s.sdp);
      } catch {
        onOpen(false);
      }
    },
  };
}

/** The big screen side: answers one phone's offer. */
export async function hostPeer(offer: Sig, signal: (s: Sig) => void, onMessage: (text: string) => void) {
  if (typeof RTCPeerConnection === 'undefined' || offer.sdp.type !== 'offer') return null;
  const pc = new RTCPeerConnection({ iceServers: ICE });
  let dc: RTCDataChannel | null = null;
  pc.ondatachannel = (e) => {
    dc = e.channel;
    dc.onmessage = (m) => typeof m.data === 'string' && onMessage(m.data);
  };
  try {
    await pc.setRemoteDescription(offer.sdp);
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    if (pc.localDescription) signal({ sdp: pc.localDescription.toJSON() });
  } catch {
    pc.close();
    return null;
  }
  return wrap(pc, () => dc);
}
