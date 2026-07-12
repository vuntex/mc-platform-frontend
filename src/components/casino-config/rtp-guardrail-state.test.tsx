import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { RtpGuardrailState } from "@/components/casino-config/rtp-guardrail-state";
import type { ConfigSaveOutcome } from "@/hooks/use-casino-config";

describe("RtpGuardrailState", () => {
  it("shows the computed RTP + verdict on success", () => {
    const outcome: ConfigSaveOutcome = {
      kind: "success",
      computedRtpBps: 9600,
      verdict: "IN_BAND",
      spins: 1_000_000,
      message: "Gespeichert.",
    };
    render(<RtpGuardrailState outcome={outcome} saving={false} />);
    expect(screen.getByText(/Berechneter RTP:/)).toBeInTheDocument();
    expect(screen.getByText(/96,00 %/)).toBeInTheDocument();
  });

  it("hard block is never forceable (no reason field, no force button)", () => {
    const outcome: ConfigSaveOutcome = {
      kind: "hard_block",
      message: "blockiert",
      backendMessage: "RTP 101%",
    };
    render(
      <RtpGuardrailState
        outcome={outcome}
        saving={false}
        onForce={vi.fn()}
      />,
    );
    expect(screen.getByText(/RTP zu hoch/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /erzwingen/i }),
    ).not.toBeInTheDocument();
  });

  it("out-of-band offers a forced retry gated on a mandatory reason", () => {
    const onForce = vi.fn();
    const outcome: ConfigSaveOutcome = {
      kind: "out_of_band",
      message: "außerhalb",
      backendMessage: "RTP 84%",
    };
    render(
      <RtpGuardrailState outcome={outcome} saving={false} onForce={onForce} />,
    );

    const forceBtn = screen.getByRole("button", { name: /erzwingen/i });
    expect(forceBtn).toBeDisabled();
    expect(onForce).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Begründung/), {
      target: { value: "bewusst niedriger RTP für Event" },
    });
    expect(forceBtn).toBeEnabled();

    fireEvent.click(forceBtn);
    expect(onForce).toHaveBeenCalledWith("bewusst niedriger RTP für Event");
  });

  it("routes a version conflict to the reload-and-reapply notice", () => {
    const onReload = vi.fn();
    const outcome: ConfigSaveOutcome = {
      kind: "version_conflict",
      message: "Konflikt",
    };
    render(
      <RtpGuardrailState outcome={outcome} saving={false} onReload={onReload} />,
    );
    expect(screen.getByText(/Versions-Konflikt/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Neu laden/ }));
    expect(onReload).toHaveBeenCalled();
  });
});
