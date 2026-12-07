import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(DIST_DIR, 'index.html')));

const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

const STANDARD_DISCLAIMER =
  'Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';

const SYSTEM_INSTRUCTION =
  'Bạn là một Dược sĩ lâm sàng giàu kinh nghiệm tại Việt Nam. Nhiệm vụ của bạn là phân tích tương tác thuốc, phân loại rõ 3 mức độ (Nhẹ, Trung bình, Nghiêm trọng), giải thích cơ chế ngắn gọn bằng tiếng Việt dễ hiểu, đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu. Nếu người dùng hỏi nội dung không liên quan đến y dược, hãy lịch sự từ chối. Luôn kết thúc bằng dòng cảnh báo: Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    isMedicalQuery: {
      type: Type.BOOLEAN,
      description: 'true nếu nội dung liên quan đến thuốc hoặc y dược; false nếu không liên quan đến y dược.',
    },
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
      description:
        'Nhận định tổng quan ngắn gọn của dược sĩ lâm sàng về đơn thuốc, hoặc lời từ chối lịch sự nếu nội dung không liên quan đến y dược.',
    },
    interactions: {
      type: Type.ARRAY,
      description:
        'Dữ liệu cho bảng tóm tắt các cặp tương tác thuốc tiềm ẩn được phát hiện, sắp xếp ưu tiên từ Nghiêm trọng đến Nhẹ.',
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
            description: 'Giải thích ngắn gọn cơ chế dược lý bằng tiếng Việt dễ hiểu.',
          },
          clinicalEffect: {
            type: Type.STRING,
            description: 'Hậu quả lâm sàng tiềm ẩn đối với người bệnh.',
          },
          managementAdvice: {
            type: Type.STRING,
            description:
              'Hướng xử trí lâm sàng và đề xuất thời điểm uống thuốc hợp lý (giãn cách giờ uống nếu có tương tác hấp thu).',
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
    administrationSchedule: {
      type: Type.ARRAY,
      description:
        'Danh sách gạch đầu dòng đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu (hoặc mảng rỗng nếu không có).',
      items: { type: Type.STRING },
    },
    clinicalPearls: {
      type: Type.ARRAY,
      description: 'Danh sách gạch đầu dòng rõ ràng nêu bật các lưu ý thực hành quan trọng cho người học.',
      items: { type: Type.STRING },
    },
    medicalDisclaimer: {
      type: Type.STRING,
      description: `Dòng cảnh báo bắt buộc ở cuối kết quả: "${STANDARD_DISCLAIMER}"`,
    },
  },
  required: [
    'isMedicalQuery',
    'recognizedMedications',
    'unrecognizedEntries',
    'overallSummary',
    'interactions',
    'administrationSchedule',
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
    `Danh sách thuốc / nội dung cần kiểm tra:\n${medications}`,
  ];
  if (patientContext.trim()) {
    promptParts.push(`Thông tin lâm sàng bổ sung của bệnh nhân:\n${patientContext.trim()}`);
  }
  promptParts.push(
    [
      'Hãy phân tích và trình bày kết quả dưới dạng bảng tóm tắt kèm gạch đầu dòng rõ ràng:',
      '- Nếu nội dung không liên quan đến y dược, đặt isMedicalQuery = false, viết lời từ chối lịch sự trong overallSummary và để trống interactions.',
      '- Nếu liên quan đến thuốc/y dược, chuẩn hóa hoạt chất, kiểm tra tương tác và điền đầy đủ dữ liệu bảng tóm tắt vào mảng interactions (phân loại rõ 3 mức độ: Nhẹ, Trung bình, Nghiêm trọng; giải thích cơ chế ngắn gọn bằng tiếng Việt dễ hiểu).',
      '- Nêu rõ các gạch đầu dòng về thời điểm uống thuốc hợp lý (nếu có tương tác hấp thu) trong administrationSchedule và các lưu ý thực hành dạng gạch đầu dòng súc tích trong clinicalPearls.',
      `- Luôn kết thúc medicalDisclaimer bằng đúng câu: "${STANDARD_DISCLAIMER}"`,
    ].join('\n')
  );

  const contents = promptParts.join('\n\n');
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema,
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

      const isMedicalQuery = parsed.isMedicalQuery !== false;
      const interactions =
        isMedicalQuery && Array.isArray(parsed.interactions)
          ? [...parsed.interactions].sort(
              (a, b) => (severityRank[a.severity] ?? 3) - (severityRank[b.severity] ?? 3)
            )
          : [];

      const rawDisclaimer =
        typeof parsed.medicalDisclaimer === 'string' ? parsed.medicalDisclaimer.trim() : '';
      const medicalDisclaimer = rawDisclaimer.endsWith(STANDARD_DISCLAIMER)
        ? rawDisclaimer
        : rawDisclaimer && !rawDisclaimer.includes(STANDARD_DISCLAIMER)
          ? `${rawDisclaimer} ${STANDARD_DISCLAIMER}`
          : STANDARD_DISCLAIMER;

      return {
        isMedicalQuery,
        recognizedMedications:
          isMedicalQuery && Array.isArray(parsed.recognizedMedications)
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
        administrationSchedule: Array.isArray(parsed.administrationSchedule)
          ? parsed.administrationSchedule.filter((item: unknown) => typeof item === 'string' && item.trim())
          : [],
        clinicalPearls: Array.isArray(parsed.clinicalPearls) ? parsed.clinicalPearls : [],
        medicalDisclaimer,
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
