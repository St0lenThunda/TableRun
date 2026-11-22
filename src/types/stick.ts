/**
 * @file stick.ts
 * @description Shared wire/runtime types for "self-aware" media sticks.
 *
 * A *stick* is a commodity HDMI streaming stick (e.g. Walmart onn. 4K) running the
 * TableRun kiosk page. These types describe three things that cross a boundary:
 *
 * 1. {@link StickIdentity} - what the stick remembers about itself in localStorage.
 * 2. {@link StickReport}   - the health "heartbeat" a stick sends to the cloud relay.
 * 3. {@link StickControl}  - the owner's remote instructions (suspend, lease, venue).
 *
 * Keeping them in one leaf file (no imports) means the owner store, the stick runtime,
 * the network service and unit tests all agree on the exact same shapes.
 */

/** Signage feed a stick should boot into once assigned to a venue. */
export type StickFeed = 'TOURNAMENT' | 'LEAGUE' | 'AUTO';

/** Overscan compensation preset for the TV the stick is plugged into. */
export type StickOverscan = 'AUTO' | 'NONE' | 'MINIMAL' | 'SAFE';

/**
 * Persistent identity a stick keeps in its own localStorage after being provisioned
 * (by scanning the box-label QR code at home, before it ever sees a bar).
 */
export interface StickIdentity {
  /** Public asset tag, e.g. "TR-STICK-005". Also the cloud storage key. */
  stickId: string;
  /**
   * Per-stick secret minted by the owner's device. It derives the offline kill / unlock /
   * renewal codes and authorises remote control writes. Treated as a deterrent, not DRM:
   * a determined hacker with the stick's browser profile could read it.
   */
  stickKey: string;
  /** Epoch ms when this stick first booted with this identity. */
  firstSeenAt: number;
  /** How many times the kiosk page has loaded with this identity. */
  bootCount: number;
}

/** Venue assignment beamed to a stick by the owner (Option 5 "tap to claim"). */
export interface StickAssignment {
  /** Venue broadcast slug the stick should follow (becomes its channel). */
  venueSlug: string;
  /** Human-readable venue name for the on-screen HUD. */
  venueName: string;
  /** Friendly screen label, e.g. "North Overhead TV". */
  screenName: string;
  /** Feed the stick should show. */
  defaultFeed: StickFeed;
  /** Overscan preset for the physical TV. */
  overscanMode: StickOverscan;
}

/** Remote instructions stored in the cloud relay for one stick. */
export interface StickControl {
  /** When true the stick must lock itself (non-payment / chargeback / stolen unit). */
  suspended: boolean;
  /**
   * When true, every online check-in silently pushes the lease expiry forward by the
   * lease length. Owners switch this off for venues that stop paying.
   */
  autoRenew: boolean;
  /** Epoch ms the local lease ends; null means "no expiry" (lifetime kit). */
  leaseExpiresAt: number | null;
  /** Venue placement, or null while the stick is still unassigned in stock. */
  assignment: StickAssignment | null;
  /** Epoch ms of the last owner write (used to show "pushed 2m ago"). */
  updatedAt: number;
}

/** Health heartbeat a stick sends on every check-in. */
export interface StickReport {
  /** Viewport size such as "1920x1080" or "3840x2160". */
  resolution: string;
  /** App version string baked at build time. */
  appVersion: string;
  /** Boot counter from the stick's identity. */
  bootCount: number;
  /** Venue slug the stick is currently following, or null when unassigned. */
  venueSlug: string | null;
  /** Epoch ms the relay received this report (stamped server-side). */
  lastSeenAt: number;
}

/** Combined cloud record returned by the status endpoint for the owner's fleet view. */
export interface StickStatusEntry {
  /** Stick the entry belongs to. */
  stickId: string;
  /** Latest heartbeat, or null if the stick has never checked in. */
  report: StickReport | null;
  /** Current remote instructions. */
  control: StickControl;
}

/**
 * Native bridge injected by the custom TableRun Android TV Kiosk APK (Approach 3/4).
 * Absent in regular Smart TV, Fire TV Silk, or desktop browsers.
 */
export interface TableRunStickBridge {
  /** True when running inside the signed Android TV Kiosk launcher APK. */
  isKioskApp: boolean;
  /** Returns hardware-bound attestation for the current stick. */
  getAttestation?: () => {
    stickId: string;
    hardwareId: string;
    signature: string;
  } | null;
}

declare global {
  interface Window {
    TableRunStickBridge?: TableRunStickBridge;
  }
}

