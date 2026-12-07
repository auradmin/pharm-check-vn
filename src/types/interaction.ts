export type SeverityLevel = 'Nghiêm trọng' | 'Trung bình' | 'Nhẹ';

export type MechanismCategory =
  | 'Dược động học'
  | 'Dược lực học'
  | 'Hỗn hợp';

export interface RecognizedMedication {
  inputName: string;
  genericName: string;
  drugClass: string;
}

export interface DrugInteractionItem {
  id: string;
  drugA: string;
  drugB: string;
  severity: SeverityLevel;
  mechanismType: MechanismCategory;
  mechanismSummary: string;
  clinicalEffect: string;
  managementAdvice: string;
  monitoringParameters: string[];
}

export interface InteractionAnalysisResponse {
  isMedicalQuery?: boolean;
  recognizedMedications: RecognizedMedication[];
  unrecognizedEntries: string[];
  overallSummary: string;
  interactions: DrugInteractionItem[];
  administrationSchedule?: string[];
  clinicalPearls: string[];
  medicalDisclaimer: string;
  analyzedAt: string;
}

export interface SampleClinicalCase {
  id: string;
  title: string;
  specialty: string;
  medicationsText: string;
  patientContext: string;
  learningFocus: string;
}

export interface LookupHistoryEntry {
  id: string;
  medicationsText: string;
  patientContext: string;
  timestamp: string;
  counts: {
    severe: number;
    moderate: number;
    mild: number;
  };
  result: InteractionAnalysisResponse;
}
