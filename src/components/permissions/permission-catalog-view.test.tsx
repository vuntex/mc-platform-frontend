import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { PermissionCatalogView } from "@/components/permissions/permission-catalog-view";
import type { PermissionCatalogResponse } from "@/lib/api/types";

const catalog: PermissionCatalogResponse = {
  groups: [
    {
      key: "roles",
      displayName: "Rollen",
      description: "Ränge verwalten",
      permissions: [
        { key: "permission.role.create", description: "Rollen anlegen" },
        { key: "permission.role.delete", description: "Rollen löschen" },
      ],
    },
    {
      key: "economy",
      displayName: "Wirtschaft",
      description: "Economy-Ansichten",
      permissions: [{ key: "permission.economy.read", description: "Wirtschaft ansehen" }],
    },
  ],
};

describe("PermissionCatalogView", () => {
  it("shows group headers but keeps permissions collapsed by default", () => {
    render(<PermissionCatalogView catalog={catalog} />);
    expect(screen.getByText("Rollen")).toBeInTheDocument();
    expect(screen.getByText("Wirtschaft")).toBeInTheDocument();
    expect(screen.queryByText("permission.role.create")).not.toBeInTheDocument();
  });

  it("expands a group when its header is clicked", () => {
    render(<PermissionCatalogView catalog={catalog} />);
    fireEvent.click(screen.getByText("Rollen"));
    expect(screen.getByText("permission.role.create")).toBeInTheDocument();
    expect(screen.getByText("permission.role.delete")).toBeInTheDocument();
  });

  it("force-opens matching groups when filtering", () => {
    render(<PermissionCatalogView catalog={catalog} query="economy" />);
    expect(screen.getByText("permission.economy.read")).toBeInTheDocument();
    expect(screen.queryByText("Rollen")).not.toBeInTheDocument();
  });

  it("auto-opens groups that contain an active permission", () => {
    render(
      <PermissionCatalogView
        catalog={catalog}
        active={["permission.economy.read"]}
        onRemove={() => {}}
      />,
    );
    // economy group auto-open -> its permission visible without interaction
    expect(screen.getByText("permission.economy.read")).toBeInTheDocument();
    // roles group has no active perm -> stays collapsed
    expect(screen.queryByText("permission.role.create")).not.toBeInTheDocument();
  });

  it("shows an empty state when nothing matches", () => {
    render(<PermissionCatalogView catalog={catalog} query="zzz-nope" />);
    expect(screen.getByText(/Keine Permissions gefunden/)).toBeInTheDocument();
  });
});
