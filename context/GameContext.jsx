"use client";

import { createContext, useContext, useMemo, useState, useCallback, useEffect } from "react";

const GameContext = createContext(null);

// 1=Crime Scene, 2=Evidence, 3=Xray (Radiographic), 4=Microscopic, 5=Summary
export const STEPS = {
  CRIME_SCENE: 1,
  EVIDENCE: 2,
  XRAY: 3,         
  MICROSCOPIC: 4,
  SUMMARY: 5,
};

let evId = 0;

export function GameProvider({ caseData, children }) {
  // ดักจับกันแครช: ถ้า caseData ไม่ส่งมา หรือส่งมาผิด ให้ Fallback เป็น Object เปล่าที่มีค่าพื้นฐาน
  const validCaseData = useMemo(() => {
    return caseData || { startingIP: 100, investigations: {} };
  }, [caseData]);

  const [step, setStep] = useState(STEPS.CRIME_SCENE);
  const [ip, setIp] = useState(validCaseData.startingIP);
  const [evidence, setEvidence] = useState([]);
  const [collected, setCollected] = useState({
    clinical: false,
    radiographic: false, 
    microscopic: false,
  });
  const [result, setResult] = useState(null);
  const [ipPulse, setIpPulse] = useState(0);
  const [discovered, setDiscovered] = useState([]); 

  const addEvidence = useCallback((entry) => {
    setEvidence((prev) => [...prev, { id: ++evId, ts: new Date(), ...entry }]);
  }, []);

  const discoverFeature = useCallback(
    (feature) => {
      let added = false;
      setDiscovered((prev) => {
        if (prev.includes(feature)) return prev;
        added = true;
        return [...prev, feature];
      });
      if (added) {
        addEvidence({ title: "Key Feature พบใต้กล้อง", text: feature, key: true });
      }
    },
    [addEvidence]
  );

  const runInvestigation = useCallback(
    (key) => {
      const inv = validCaseData.investigations?.[key];
      if (!inv) return false;
      if (collected[key]) return false;
      if (ip < inv.cost) return false;

      setIp((v) => v - inv.cost);
      setIpPulse((n) => n + 1);
      setCollected((c) => ({ ...c, [key]: true }));
      addEvidence({
        title: inv.evidenceTitle || inv.label,
        text: inv.finding,
        key: key === "microscopic" || key === "radiographic", 
      });
      return true;
    },
    [validCaseData, collected, ip, addEvidence]
  );

  const goTo = useCallback((s) => setStep(s), []);

  // 🛠️ แก้ไขฟังก์ชัน reset ไม่ให้ผูกมัดจนเกิด Infinite Loop
  const reset = useCallback(() => {
    setStep(STEPS.CRIME_SCENE);
    setIp(validCaseData.startingIP);
    setEvidence([]);
    setCollected({ clinical: false, radiographic: false, microscopic: false });
    setResult(null);
    setDiscovered([]);
    evId = 0; 
  }, [validCaseData.startingIP]);

  // 🛠️ ดักจับตอนเปลี่ยนเคสคนไข้ โดยแกะเอาเฉพาะ ID มาเช็ก ป้องกันลูปนรกซ้อนลูป
  useEffect(() => {
    setStep(STEPS.CRIME_SCENE);
    setIp(validCaseData.startingIP);
    setEvidence([]);
    setCollected({ clinical: false, radiographic: false, microscopic: false });
    setResult(null);
    setDiscovered([]);
    evId = 0;
  }, [validCaseData.id, validCaseData.startingIP]);

  const value = useMemo(
    () => ({
      c: validCaseData, // ส่งตัวแปรที่ดึงจาก DB และผ่านการแปลงคีย์ไปให้หน้าบ้านใช้
      step,
      ip,
      evidence,
      collected,
      result,
      ipPulse,
      discovered,
      setResult,
      addEvidence,
      discoverFeature,
      runInvestigation,
      goTo,
      reset,
    }),
    [validCaseData, step, ip, evidence, collected, result, ipPulse, discovered, addEvidence, discoverFeature, runInvestigation, goTo, reset]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside <GameProvider>");
  return ctx;
}