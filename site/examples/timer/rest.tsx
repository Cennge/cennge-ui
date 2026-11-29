"use client";

import { Timer } from "cennge-ui";

export default function RestTimer() {
  return <Timer duration={120} label="Rest" adjustStep={30} />;
}
