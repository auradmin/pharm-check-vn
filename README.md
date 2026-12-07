# PharmCheck VN — Trợ lý Tra cứu & Cảnh báo Tương tác Thuốc

Ứng dụng web hỗ trợ sinh viên Dược thực hành phân tích đơn thuốc, rà soát tương tác thuốc tiềm ẩn theo vai trò Dược sĩ lâm sàng, phân loại mức độ nghiêm trọng và giải thích cơ chế dược động học / dược lực học.

## Tính năng chính

- **Nhập đơn thuốc linh hoạt**: Nhập danh sách nhiều thuốc cùng lúc (ngăn cách bằng dấu phẩy hoặc xuống dòng), thêm nhanh từng thuốc và bổ sung bối cảnh lâm sàng của bệnh nhân.
- **Chuẩn hóa hoạt chất**: Nhận diện và đối chiếu tên thuốc nhập vào sang tên hoạt chất chuẩn quốc tế (INN) và nhóm dược lý.
- **Phân tích & phân loại mức độ tương tác**: Phân chia rõ ràng theo 3 mức độ (`Nghiêm trọng`, `Trung bình`, `Nhẹ`) cùng bộ lọc trực quan.
- **Giải thích cơ chế & hướng xử trí**: Trình bày ngắn gọn cơ chế dược động học / dược lực học, hậu quả lâm sàng, khuyến cáo xử trí và chỉ số cần theo dõi.
- **Ca lâm sàng mẫu & lịch sử tra cứu**: Tích hợp sẵn 4 ca lâm sàng thực hành và lưu 5 lần tra cứu gần nhất trên trình duyệt.
- **Cảnh báo miễn trừ trách nhiệm y khoa**: Luôn hiển thị ở cuối mỗi kết quả phân tích.

## Công nghệ sử dụng

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Node.js, Express
- **AI SDK**: `@google/genai`

## Cài đặt và chạy cục bộ

### 1. Yêu cầu môi trường

- Node.js >= 22

### 2. Cài đặt phụ thuộc

```bash
npm install
```

### 3. Cấu hình biến môi trường

Sao chép file `.env.example` thành `.env` và điền khóa API:

```env
GEMINI_API_KEY="your_gemini_api_key"
```

### 4. Chạy ứng dụng

- **Môi trường phát triển** (chạy đồng thời Express API và Vite middleware trên cổng `3000`):

```bash
npm run dev
```

- **Kiểm tra kiểu TypeScript**:

```bash
npm run lint
```

- **Build và chạy production**:

```bash
npm run build
npm start
```

## Cấu trúc thư mục chính

```text
├── index.html
├── server.ts                  # Máy chủ Express & endpoint /api/analyze-interactions
├── vite.config.ts
├── src/
│   ├── App.tsx                # Giao diện chính và quản lý trạng thái tra cứu
│   ├── components/
│   │   ├── TopBar.tsx         # Thanh điều hướng đầu trang
│   │   └── InteractionResults.tsx # Hiển thị kết quả phân tích và bộ lọc mức độ
│   ├── data/
│   │   └── sampleCases.ts     # Danh sách ca lâm sàng mẫu và nội dung miễn trừ trách nhiệm
│   └── types/
│       └── interaction.ts     # Định nghĩa kiểu dữ liệu TypeScript
```

## Lưu ý y khoa

Kết quả phân tích chỉ mang tính chất tham khảo phục vụ mục đích học tập và nghiên cứu cho sinh viên Dược, không thay thế cho chẩn đoán, kê đơn hoặc quyết định điều trị chuyên môn của bác sĩ và dược sĩ lâm sàng.

---

Copyright © 2026 PharmCheck VN
