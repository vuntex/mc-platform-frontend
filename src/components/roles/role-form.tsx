"use client";

import type { RoleResponse, RoleWriteRequest } from "@/lib/api/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ColorField } from "@/components/permissions/color-field";
import { IconField } from "@/components/permissions/icon-field";

export interface RoleFormState {
  name: string;
  displayName: string;
  color: string;
  prefix: string;
  suffix: string;
  tabListColor: string;
  tabListIcon: string | null;
  displayIcon: string | null;
  weight: string;
  teamRank: boolean;
  active: boolean;
}

export function emptyRoleForm(): RoleFormState {
  return {
    name: "",
    displayName: "",
    color: "",
    prefix: "",
    suffix: "",
    tabListColor: "",
    tabListIcon: null,
    displayIcon: null,
    weight: "0",
    teamRank: false,
    active: true,
  };
}

export function roleToForm(role: RoleResponse): RoleFormState {
  return {
    name: role.name,
    displayName: role.displayName,
    color: role.color ?? "",
    prefix: role.prefix ?? "",
    suffix: role.suffix ?? "",
    tabListColor: role.tabListColor ?? "",
    tabListIcon: role.tabListIcon,
    displayIcon: role.displayIcon,
    weight: String(role.weight),
    teamRank: role.teamRank,
    active: role.active,
  };
}

function orNull(value: string): string | null {
  const t = value.trim();
  return t.length ? t : null;
}

export function formToWriteRequest(form: RoleFormState): RoleWriteRequest {
  return {
    name: form.name.trim(),
    displayName: form.displayName.trim(),
    color: orNull(form.color),
    prefix: orNull(form.prefix),
    suffix: orNull(form.suffix),
    tabListColor: orNull(form.tabListColor),
    tabListIcon: form.tabListIcon,
    displayIcon: form.displayIcon,
    weight: Number.parseInt(form.weight, 10) || 0,
    teamRank: form.teamRank,
    active: form.active,
  };
}

interface RoleFormProps {
  value: RoleFormState;
  onChange: (value: RoleFormState) => void;
  disabled?: boolean;
}

/** Controlled role master-data fields (no submit button — the page owns actions). */
export function RoleForm({ value, onChange, disabled }: RoleFormProps) {
  function set<K extends keyof RoleFormState>(key: K, v: RoleFormState[K]) {
    onChange({ ...value, [key]: v });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="role-name">Name (intern)</Label>
          <Input
            id="role-name"
            value={value.name}
            onChange={(e) => set("name", e.target.value)}
            disabled={disabled}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role-displayName">Anzeigename</Label>
          <Input
            id="role-displayName"
            value={value.displayName}
            onChange={(e) => set("displayName", e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      <ColorField
        id="role-color"
        label="Farbe"
        value={value.color}
        onChange={(v) => set("color", v)}
        disabled={disabled}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="role-prefix">Prefix</Label>
          <Input
            id="role-prefix"
            value={value.prefix}
            onChange={(e) => set("prefix", e.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role-suffix">Suffix</Label>
          <Input
            id="role-suffix"
            value={value.suffix}
            onChange={(e) => set("suffix", e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      <ColorField
        id="role-tabListColor"
        label="TabList-Farbe"
        value={value.tabListColor}
        onChange={(v) => set("tabListColor", v)}
        disabled={disabled}
      />

      <IconField
        id="role-tabListIcon"
        label="TabList-Icon"
        value={value.tabListIcon}
        onChange={(v) => set("tabListIcon", v)}
        disabled={disabled}
      />
      <IconField
        id="role-displayIcon"
        label="Display-Icon"
        value={value.displayIcon}
        onChange={(v) => set("displayIcon", v)}
        disabled={disabled}
      />

      <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="role-weight">Weight (Anzeige-Priorität)</Label>
          <Input
            id="role-weight"
            type="number"
            value={value.weight}
            onChange={(e) => set("weight", e.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="space-y-3 pb-2">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input"
              checked={value.teamRank}
              onChange={(e) => set("teamRank", e.target.checked)}
              disabled={disabled}
            />
            Team-Rang
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input"
              checked={value.active}
              onChange={(e) => set("active", e.target.checked)}
              disabled={disabled}
            />
            Aktiv
          </label>
        </div>
      </div>
    </div>
  );
}
