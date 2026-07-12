import { describe, expect, it } from "vitest";

import {
  auditActionLabel,
  auditNewValueLabel,
  auditTargetLabel,
  statusLabel,
  statusTone,
} from "@/lib/casino/control-format";

describe("statusTone / statusLabel", () => {
  it("maps each effective status to a tone + label", () => {
    expect(statusTone("AVAILABLE")).toBe("open");
    expect(statusTone("MAINTENANCE")).toBe("maintenance");
    expect(statusTone("DISABLED")).toBe("closed");
    expect(statusLabel("AVAILABLE")).toBe("Offen");
    expect(statusLabel("MAINTENANCE")).toBe("Wartung");
    expect(statusLabel("DISABLED")).toBe("Geschlossen");
  });
});

describe("auditTargetLabel", () => {
  it("names the global target and reuses game labels", () => {
    expect(auditTargetLabel("GLOBAL")).toBe("Global (Wartung)");
    expect(auditTargetLabel("CRASH")).toBe("Crash");
    expect(auditTargetLabel("SLOTS")).toBe("Slots");
  });
});

describe("auditActionLabel", () => {
  it("labels known actions and passes unknown ones through", () => {
    expect(auditActionLabel("HARD_STOP")).toBe("Hard-Stop");
    expect(auditActionLabel("TOGGLE_GAME")).toBe("Spiel umgeschaltet");
    expect(auditActionLabel("FUTURE")).toBe("FUTURE");
  });
});

describe("auditNewValueLabel", () => {
  it("describes the resulting value (no old->new pair exists in the contract)", () => {
    expect(auditNewValueLabel("TOGGLE_GAME", true)).toBe("Aktiviert (offen)");
    expect(auditNewValueLabel("TOGGLE_GAME", false)).toBe(
      "Deaktiviert (geschlossen)",
    );
    expect(auditNewValueLabel("TOGGLE_MAINTENANCE", true)).toBe(
      "Wartung an (Casino zu)",
    );
    expect(auditNewValueLabel("TOGGLE_MAINTENANCE", false)).toBe(
      "Wartung aus (Casino offen)",
    );
  });

  it("shows the abort outcome for a hard-stop, ignoring newValue", () => {
    expect(auditNewValueLabel("HARD_STOP", null)).toBe("Runde abgebrochen");
  });

  it("falls back to em dash when a toggle carries no value", () => {
    expect(auditNewValueLabel("TOGGLE_GAME", null)).toBe("—");
  });
});
