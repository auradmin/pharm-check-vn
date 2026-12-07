import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(DIST_DIR, 'index.html')));

const STANDARD_DISCLAIMER =
  'Cảnh báo miễn trừ trách nhiệm y khoa: Kết quả phân tích này chỉ mang tính chất tham khảo phục vụ mục đích học tập và nghiên cứu cho sinh viên Dược. Thông tin không thay thế cho chẩn đoán, kê đơn hoặc quyết định điều trị chuyên môn của bác sĩ và dược sĩ lâm sàng có chứng chỉ hành nghề. Luôn đối chiếu lại với Dược thư Quốc gia Việt Nam, tờ hướng dẫn sử dụng thuốc chính thức và tình trạng lâm sàng thực tế của người bệnh trước khi áp dụng.';

const SYSTEM_INSTRUCTION = `Bạn là một Dược sĩ Lâm sàng giàu kinh nghiệm đang hướng dẫn sinh viên Dược thực hành phân tích đơn thuốc và tra cứu tương tác thuốc (Drug-Drug Interactions - DDI).

Nhiệm vụ của bạn khi nhận danh sách thuốc bệnh nhân đang dùng (và bối cảnh bệnh nhân nếu có):
1. Chuẩn hóa tên hoạt chất (INN/genericName) và nhóm dược lý (drugClass) cho từng thuốc nhận diện được; liệt kê các mục không rõ hoặc không phải thuốc vào unrecognizedEntries nếu có.
2. Kiểm tra toàn diện tất cả các cặp tương tác thuốc - thuốc tiềm ẩn giữa các thuốc trong danh sách (kể cả tương tác dược động học qua CYP450, P-gp, OATP, pH dạ dày, gắn protein huyết tương, thải trừ thận và tương tác dược lực học hiệp đồng, đối kháng, cộng gộp độc tính như xuất huyết, kéo dài QTc, tăng kali máu, hạ đường huyết, suy thận cấp...).
3. Phân loại mức độ nghiêm trọng của mỗi cặp tương tác CHÍNH XÁC theo một trong 3 giá trị:
   - "Nghiêm trọng": Chống chỉ định phối hợp hoặc nguy cơ đe dọa tính mạng / tổn thương cơ quan nặng, cần tránh dùng chung hoặc thay thuốc ngay.
   - "Trung bình": Có ý nghĩa lâm sàng rõ rệt, thường cần hiệu chỉnh liều, giãn cách thời điểm dùng hoặc theo dõi xét nghiệm/triệu chứng sát sao.
   - "Nhẹ": Tác động lâm sàng hạn chế, ít khi cần thay đổi phác đồ nhưng sinh viên cần biết cơ chế để lưu ý theo dõi.
4. Giải thích cơ chế tương tác ngắn gọn, chính xác, đi thẳng vào bản chất dược lý (ví dụ: enzyme CYP cụ thể, chất vận chuyển, hoặc đích tác động dược lực) để sinh viên Dược dễ nắm bắt.
5. Nêu rõ hậu quả lâm sàng, khuyến cáo xử trí thực tế và các chỉ số cần theo dõi (ví dụ: INR, Kali máu, Creatinine/eGFR, CK, QTc, đường huyết...).
6. Luôn trả về đúng trường medicalDisclaimer bằng tiếng Việt cảnh báo miễn trừ trách nhiệm y khoa ở cuối kết quả.

Yêu cầu ngôn ngữ: Tiếng Việt chuẩn chuyên ngành Dược học (có giữ thuật ngữ quốc tế/hoạt chất như CYP3A4, P-gp, INR, QTc, eGFR khi cần thiết cho độ chính xác học thuật). Nếu danh sách thuốc có ít hơn 2 thuốc hợp lệ hoặc không có tương tác nào đáng kể, vẫn phân tích rõ ràng và để mảng interactions là rỗng nếu thực sự không có tương tác.`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    recognizedMedications: {
      type: Type.ARRAY,
      description: 'Danh sách các thuốc đã được nhận diện và chuẩn hóa hoạt chất.',
      items: {
        type: Type.OBJECT,
        properties: {
          inputName: { type: Type.STRING, description: 'Tên thuốc người dùng nhập vào.' },
          genericName: { type: Type.STRING, description: 'Tên hoạt chất chuẩn quốc tế (INN).' },
          drugClass: { type: Type.STRING, description: 'Nhóm dược lý bằng tiếng Việt.' },
        },
        required: ['inputName', 'genericName', 'drugClass'],
      },
    },
    unrecognizedEntries: {
      type: Type.ARRAY,
      description: 'Các chuỗi nhập vào không nhận diện được là thuốc hoặc thực phẩm chức năng rõ ràng.',
      items: { type: Type.STRING },
    },
    overallSummary: {
      type: Type.STRING,
      description: 'Nhận định tổng quan của dược sĩ lâm sàng về mức độ an toàn của đơn thuốc (2-3 câu ngắn gọn).',
    },
    interactions: {
      type: Type.ARRAY,
      description: 'Danh sách các cặp tương tác thuốc tiềm ẩn được phát hiện, sắp xếp ưu tiên từ Nghiêm trọng đến Nhẹ.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'Mã định danh ngắn duy nhất cho cặp tương tác, ví dụ ddi-1.' },
          drugA: { type: Type.STRING, description: 'Tên hoạt chất thuốc thứ nhất.' },
          drugB: { type: Type.STRING, description: 'Tên hoạt chất thuốc thứ hai.' },
          severity: {
            type: Type.STRING,
            enum: ['Nghiêm trọng', 'Trung bình', 'Nhẹ'],
            description: 'Mức độ nghiêm trọng: Nghiêm trọng, Trung bình hoặc Nhẹ.',
          },
          mechanismType: {
            type: Type.STRING,
            enum: ['Dược động học', 'Dược lực học', 'Hỗn hợp'],
            description: 'Phân loại cơ chế tương tác.',
          },
          mechanismSummary: {
            type: Type.STRING,
            description: 'Giải thích ngắn gọn cơ chế dược lý (enzyme CYP, chất vận chuyển, hoặc cơ chế dược lực).',
          },
          clinicalEffect: {
            type: Type.STRING,
            description: 'Hậu quả lâm sàng tiềm ẩn đối với người bệnh.',
          },
          managementAdvice: {
            type: Type.STRING,
            description: 'Hướng xử trí lâm sàng cho dược sĩ / sinh viên Dược (thay thế thuốc, chỉnh liều, giãn cách giờ uống).',
          },
          monitoringParameters: {
            type: Type.ARRAY,
            description: 'Các thông số cận lâm sàng hoặc triệu chứng cần theo dõi.',
            items: { type: Type.STRING },
          },
        },
        required: [
          'id',
          'drugA',
          'drugB',
          'severity',
          'mechanismType',
          'mechanismSummary',
          'clinicalEffect',
          'managementAdvice',
          'monitoringParameters',
        ],
      },
    },
    clinicalPearls: {
      type: Type.ARRAY,
      description: '2-3 điểm nhấn học thuật hoặc lưu ý thực hành quan trọng cho sinh viên Dược về đơn thuốc này.',
      items: { type: Type.STRING },
    },
    medicalDisclaimer: {
      type: Type.STRING,
      description: 'Dòng cảnh báo miễn trừ trách nhiệm y khoa bắt buộc bằng tiếng Việt.',
    },
  },
  required: [
    'recognizedMedications',
    'unrecognizedEntries',
    'overallSummary',
    'interactions',
    'clinicalPearls',
    'medicalDisclaimer',
  ],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function analyzeWithRetry(medications: string, patientContext: string) {
  const ai = getGeminiClient();
  const promptParts = [
    `Danh sách thuốc bệnh nhân đang sử dụng:\n${medications}`,
  ];
  if (patientContext.trim()) {
    promptParts.push(`Thông tin lâm sàng bổ sung của bệnh nhân:\n${patientContext.trim()}`);
  }
  promptParts.push(
    'Hãy phân tích toàn bộ các tương tác thuốc tiềm ẩn theo vai trò dược sĩ lâm sàng hướng dẫn sinh viên Dược.'
  );

  const contents = promptParts.join('\n\n');
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }

      const parsed = JSON.parse(rawText);
      const severityRank: Record<string, number> = {
        'Nghiêm trọng': 0,
        'Trung bình': 1,
        'Nhẹ': 2,
      };

      const interactions = Array.isArray(parsed.interactions)
        ? [...parsed.interactions].sort(
            (a, b) => (severityRank[a.severity] ?? 3) - (severityRank[b.severity] ?? 3)
          )
        : [];

      return {
        recognizedMedications: Array.isArray(parsed.recognizedMedications)
          ? parsed.recognizedMedications
          : [],
        unrecognizedEntries: Array.isArray(parsed.unrecognizedEntries)
          ? parsed.unrecognizedEntries
          : [],
        overallSummary:
          typeof parsed.overallSummary === 'string' && parsed.overallSummary.trim()
            ? parsed.overallSummary.trim()
            : 'Đã hoàn tất rà soát danh sách thuốc.',
        interactions,
        clinicalPearls: Array.isArray(parsed.clinicalPearls) ? parsed.clinicalPearls : [],
        medicalDisclaimer:
          typeof parsed.medicalDisclaimer === 'string' && parsed.medicalDisclaimer.trim()
            ? parsed.medicalDisclaimer.trim()
            : STANDARD_DISCLAIMER,
        analyzedAt: new Date().toISOString(),
      };
    } catch (err) {
      lastError = err;
      const errMessage = err instanceof Error ? err.message : String(err);
      if (
        errMessage.includes('MISSING_API_KEY') ||
        errMessage.includes('API_KEY_INVALID') ||
        errMessage.includes('PERMISSION_DENIED') ||
        errMessage.includes('403') ||
        errMessage.includes('400')
      ) {
        throw err;
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/analyze-interactions', async (req: Request, res: Response) => {
    try {
      const medications = typeof req.body?.medications === 'string' ? req.body.medications.trim() : '';
      const patientContext =
        typeof req.body?.patientContext === 'string' ? req.body.patientContext.trim() : '';

      if (!medications) {
        res.status(400).json({
          error: 'Vui lòng nhập danh sách ít nhất 2 loại thuốc để tiến hành phân tích tương tác.',
        });
        return;
      }

      if (medications.length > 3000) {
        res.status(400).json({
          error: 'Danh sách thuốc vượt quá độ dài cho phép (tối đa 3.000 ký tự).',
        });
        return;
      }

      const result = await analyzeWithRetry(medications, patientContext);
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Drug interaction analysis error:', msg);

      if (msg === 'MISSING_API_KEY') {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }

      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(403).json({
          error:
            'Khóa API Gemini không hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra lại trong Settings > Secrets.',
        });
        return;
      }

      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error:
            'Hệ thống đang chạm giới hạn lượt gọi AI tạm thời. Vui lòng thử lại sau ít phút.',
        });
        return;
      }

      res.status(500).json({
        error:
          'Không thể hoàn tất phân tích tương tác thuốc vào lúc này. Vui lòng thử lại sau.',
      });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PharmCheck VN server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
