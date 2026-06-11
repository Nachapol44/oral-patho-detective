"use client";

import { useGame, STEPS } from "@/context/GameContext";
import StepCrimeScene from "./steps/StepCrimeScene";
import StepEvidence from "./steps/StepEvidence";
import StepXray from "./steps/StepXray"; // 🌟 import หน้า Xray เพิ่มเข้ามาตรงนี้ครับพี่
import StepMicroscopic from "./steps/StepMicroscopic";
import StepSummary from "./steps/StepSummary";

export default function MainViewport() {
  const { step } = useGame();

  return (
    // 🌊 เพิ่ม overflow-y-auto เข้าไปตรงนี้ เพื่อให้หน้าเกมที่เนื้อหายาวเกินจอ สามารถไถขึ้นลงได้ครับ!
    <section className="relative flex h-full w-full flex-col overflow-y-auto">
      {step === STEPS.CRIME_SCENE && <StepCrimeScene />}
      {step === STEPS.EVIDENCE && <StepEvidence />}
      {step === STEPS.XRAY && <StepXray />} {/* 🌟 เพิ่มเงื่อนไขเปิดหน้า Xray ตรงนี้เลยครับ */}
      {step === STEPS.MICROSCOPIC && <StepMicroscopic />}
      {step === STEPS.SUMMARY && <StepSummary />}
    </section>
  );
}