import type { SampleClinicalCase } from '../types/interaction';

export const SAMPLE_CLINICAL_CASES: SampleClinicalCase[] = [
  {
    id: 'cv-anticoag',
    title: 'Tim mạch & Chống đông',
    specialty: 'Nội tim mạch',
    medicationsText: 'Warfarin, Aspirin, Omeprazole, Amiodarone',
    patientContext: 'Bệnh nhân nam 68 tuổi, rung nhĩ kèm bệnh mạch vành mạn.',
    learningFocus: 'Ức chế CYP2C9/2C19, hiệp đồng chống kết tập tiểu cầu và nguy cơ xuất huyết tiêu hóa.',
  },
  {
    id: 'dm-antibiotic',
    title: 'Đái tháo đường & Nhiễm khuẩn',
    specialty: 'Nội tiết',
    medicationsText: 'Metformin, Glimepiride, Ciprofloxacin, Atorvastatin',
    patientContext: 'Bệnh nhân nữ 62 tuổi, đái tháo đường type 2, nhiễm khuẩn tiết niệu, eGFR 42 mL/phút.',
    learningFocus: 'Rối loạn đường huyết do fluoroquinolone, tích lũy metformin khi suy thận và tương tác chuyển hóa.',
  },
  {
    id: 'htn-nsaid',
    title: 'Tăng huyết áp & Giảm đau (Triple Whammy)',
    specialty: 'Cơ xương khớp',
    medicationsText: 'Enalapril, Furosemide, Ibuprofen, Spironolactone',
    patientContext: 'Bệnh nhân 71 tuổi, suy tim nhẹ và thoái hóa khớp gối.',
    learningFocus: 'Tam giác suy thận cấp (ACEi + Lợi tiểu + NSAID) và nguy cơ tăng kali máu.',
  },
  {
    id: 'macrolide-statin',
    title: 'Rối loạn lipid & Kháng sinh Macrolide',
    specialty: 'Hô hấp',
    medicationsText: 'Simvastatin, Clarithromycin, Amlodipine, Clopidogrel',
    patientContext: 'Bệnh nhân nam 59 tuổi, viêm phổi cộng đồng, đang điều trị duy trì sau đặt stent.',
    learningFocus: 'Ức chế mạnh CYP3A4 gây tiêu cơ vân và tương tác vận chuyển OATP1B1.',
  },
];

export const DEFAULT_MEDICAL_DISCLAIMER =
  'Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';
