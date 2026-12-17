"use client";

import { SAMPLE_A, SAMPLE_B, type PersonProfile } from "@/lib/people";
import { drawSamplePortrait } from "@/lib/portraits/samples";
import type { Appearance } from "@/lib/scene/character";

export type HeadKind = "sculpt" | "external" | "blender-head" | "blender-body";

export type PersonState = PersonProfile & {
  image: CanvasImageSource | null;
  previewUrl: string;
  headKind: HeadKind;
};

export const HEAD_BADGE: Record<HeadKind, string> = {
  sculpt: "写实雕塑头模",
  external: "商业 3D 头模",
  "blender-head": "Blender 头部",
  "blender-body": "Blender 全身",
};

export function makeSample(slot: "A" | "B"): PersonState {
  const profile = slot === "A" ? SAMPLE_A : SAMPLE_B;
  const canvas = drawSamplePortrait(slot);
  return {
    ...profile,
    tags: [...profile.tags],
    crop: { ...profile.crop },
    image: canvas,
    previewUrl: canvas.toDataURL("image/jpeg", 0.86),
    headKind: "sculpt",
  };
}

export function appearanceOf(person: PersonState): Appearance {
  return { gender: person.gender, body: person.body, outfit: person.outfit, hair: person.hair };
}
