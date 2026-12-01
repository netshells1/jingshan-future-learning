import { language } from "./i18n.js";

const messages = {
  "zh-CN": [
    "问题反馈", "关闭", "反馈会附上当前章节，方便老师定位问题。", "反馈类型", "功能异常", "内容纠错", "功能建议",
    "问题描述", "请描述操作步骤、遇到的问题或建议（5–2000 字）。", "联系方式（选填）", "邮箱或其他联系方式",
    "反馈保存在本机。静态网页可下载反馈文件交给老师。", "提交反馈", "请输入 5–2000 字的问题描述。",
    "反馈已保存，老师可在运行实验的电脑上查看此文件。", "下载反馈文件后，请将文件交给老师。", "下载反馈", "正在保存…",
  ],
  "zh-Hant": [
    "問題回饋", "關閉", "回饋會附上目前章節，方便老師定位問題。", "回饋類型", "功能異常", "內容勘誤", "功能建議",
    "問題描述", "請描述操作步驟、遇到的問題或建議（5–2000 字）。", "聯絡方式（選填）", "電子郵件或其他聯絡方式",
    "回饋儲存在本機。靜態網頁可下載回饋檔案交給老師。", "提交回饋", "請輸入 5–2000 字的問題描述。",
    "回饋已儲存，老師可在執行實驗的電腦上查看此檔案。", "下載回饋檔案後，請將檔案交給老師。", "下載回饋", "正在儲存…",
  ],
  en: [
    "Feedback", "Close", "The current chapter is included so your teacher can find the issue.", "Feedback type", "Feature issue", "Content correction", "Feature suggestion",
    "Description", "Describe what happened or what you suggest (5–2,000 characters).", "Contact (optional)", "Email or other contact details",
    "Feedback is saved locally. On a static site, download the file for your teacher.", "Submit feedback", "Enter a description of 5–2,000 characters.",
    "Feedback saved. Your teacher can read this file on the computer running the lab.", "Download the feedback file and give it to your teacher.", "Download feedback", "Saving…",
  ],
  ja: [
    "フィードバック", "閉じる", "先生が確認できるように、現在の章も記録します。", "種類", "動作の問題", "内容の訂正", "機能の提案",
    "説明", "操作手順や問題、提案を5～2000文字で入力してください。", "連絡先（任意）", "メールアドレスなど",
    "この端末に保存します。静的サイトではファイルをダウンロードして先生に渡せます。", "送信", "5～2000文字で入力してください。",
    "保存しました。先生は実験を実行している端末でこのファイルを確認できます。", "ファイルをダウンロードして先生に渡してください。", "ダウンロード", "保存中…",
  ],
  ko: [
    "의견 보내기", "닫기", "선생님이 확인할 수 있도록 현재 단원을 첨부합니다.", "유형", "기능 오류", "내용 수정", "기능 제안",
    "설명", "실행 단계, 문제 또는 제안을 5~2,000자로 적어 주세요.", "연락처(선택)", "이메일 또는 다른 연락처",
    "이 컴퓨터에 저장합니다. 정적 사이트에서는 파일을 내려받아 선생님께 전달하세요.", "제출", "설명을 5~2,000자로 입력하세요.",
    "저장했습니다. 선생님은 실험을 실행하는 컴퓨터에서 이 파일을 확인할 수 있습니다.", "파일을 내려받아 선생님께 전달하세요.", "파일 다운로드", "저장 중…",
  ],
  tr: [
    "Geri bildirim", "Kapat", "Öğretmeninizin sorunu bulabilmesi için geçerli bölüm eklenir.", "Tür", "İşlev sorunu", "İçerik düzeltmesi", "Özellik önerisi",
    "Açıklama", "Adımları, sorunu veya önerinizi yazın (5–2000 karakter).", "İletişim (isteğe bağlı)", "E-posta veya başka bir iletişim bilgisi",
    "Geri bildirim bu bilgisayara kaydedilir. Statik sitede dosyayı öğretmeniniz için indirebilirsiniz.", "Gönder", "5–2000 karakterlik bir açıklama girin.",
    "Kaydedildi. Öğretmeniniz deneyi çalıştıran bilgisayarda bu dosyayı okuyabilir.", "Dosyayı indirip öğretmeninize verin.", "Dosyayı indir", "Kaydediliyor…",
  ],
  es: [
    "Comentarios", "Cerrar", "Se incluye el capítulo actual para que el docente pueda revisar el problema.", "Tipo", "Error de funcionamiento", "Corrección de contenido", "Sugerencia",
    "Descripción", "Describe los pasos, el problema o tu sugerencia (5–2000 caracteres).", "Contacto (opcional)", "Correo u otro medio de contacto",
    "Los datos se guardan en este equipo. En un sitio estático, descarga el archivo para tu docente.", "Enviar", "Escribe una descripción de 5–2000 caracteres.",
    "Guardado. Tu docente puede leer este archivo en el equipo que ejecuta el laboratorio.", "Descarga el archivo y entrégaselo a tu docente.", "Descargar archivo", "Guardando…",
  ],
  vi: [
    "Phản hồi", "Đóng", "Chương hiện tại được đính kèm để giáo viên kiểm tra.", "Loại phản hồi", "Lỗi chức năng", "Sửa nội dung", "Đề xuất chức năng",
    "Mô tả", "Mô tả các bước, vấn đề hoặc đề xuất (5–2000 ký tự).", "Liên hệ (không bắt buộc)", "Email hoặc thông tin liên hệ khác",
    "Phản hồi được lưu trên máy này. Với trang tĩnh, hãy tải tệp để gửi cho giáo viên.", "Gửi phản hồi", "Nhập mô tả dài 5–2000 ký tự.",
    "Đã lưu. Giáo viên có thể đọc tệp này trên máy chạy thí nghiệm.", "Hãy tải tệp phản hồi và chuyển cho giáo viên.", "Tải phản hồi", "Đang lưu…",
  ],
};

async function saveLocally(record) {
  if (!["127.0.0.1", "localhost"].includes(location.hostname)) return null;
  const endpoint = "/api/feedback";
  try {
    const status = await fetch(endpoint, { signal: AbortSignal.timeout(3000) });
    if (!status.ok || (await status.json()).service !== "neurolab-local-feedback") return null;
    const response = await fetch(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record), signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const saved = await response.json();
    return saved.service === "neurolab-local-feedback" && typeof saved.file === "string" ? saved.file : null;
  } catch {
    return null;
  }
}

export function bindFeedback(button) {
  button.addEventListener("click", () => {
    const [title, closeLabel, intro, typeLabel, bug, content, suggestion, descriptionLabel, placeholder,
      contactLabel, contactHint, storage, submitLabel, validation, savedMessage, downloadMessage, downloadLabel, saving] = messages[language];
    const dialog = document.createElement("dialog");
    dialog.className = "feedback-dialog";
    dialog.setAttribute("aria-labelledby", "feedback-title");
    dialog.lang = language;
    dialog.innerHTML = `
      <header><h2 id="feedback-title"></h2><button class="feedback-close" type="button">×</button></header>
      <form><p class="feedback-intro"></p>
        <label><span></span><select name="category"><option value="bug"></option><option value="content"></option><option value="suggestion"></option></select></label>
        <label><span></span><textarea name="description" required minlength="5" maxlength="2000" rows="5"></textarea></label>
        <label><span></span><input name="contact" maxlength="200"></label>
        <p class="feedback-storage"></p><button class="feedback-submit" type="submit"></button>
      </form><div role="status" class="feedback-result"></div>`;
    const form = dialog.querySelector("form");
    const description = form.elements.description;
    const close = dialog.querySelector(".feedback-close");
    const submit = dialog.querySelector(".feedback-submit");
    dialog.querySelector("h2").textContent = title;
    dialog.querySelector(".feedback-intro").textContent = intro;
    dialog.querySelector(".feedback-storage").textContent = storage;
    submit.textContent = submitLabel;
    close.setAttribute("aria-label", closeLabel);
    form.querySelectorAll("label span").forEach((span, i) => { span.textContent = [typeLabel, descriptionLabel, contactLabel][i]; });
    Array.from(form.elements.category.options).forEach((opt, i) => { opt.textContent = [bug, content, suggestion][i]; });
    description.placeholder = placeholder;
    form.elements.contact.placeholder = contactHint;
    const page = location.pathname + location.search + location.hash;
    let fileURL;
    close.onclick = () => dialog.close();
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      if (fileURL) URL.revokeObjectURL(fileURL);
      dialog.remove();
      button.focus();
    }, { once: true });
    description.oninput = () => description.setCustomValidity("");
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const detail = description.value.trim();
      if (Array.from(detail).length < 5) {
        description.setCustomValidity(validation);
        description.reportValidity();
        return;
      }
      const record = { category: form.elements.category.value, description: detail, contact: form.elements.contact.value.trim(),
        page: page.slice(0, 1500), createdAt: new Date().toISOString() };
      submit.disabled = true;
      submit.textContent = saving;
      const file = await saveLocally(record);
      if (!dialog.open) return;
      form.hidden = true;
      const status = dialog.querySelector(".feedback-result");
      const result = document.createElement("p");
      result.textContent = file ? savedMessage : downloadMessage;
      status.append(result);
      if (file) {
        const output = document.createElement("code");
        output.textContent = file;
        status.append(output);
      } else {
        const link = document.createElement("a");
        fileURL = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
        link.href = fileURL;
        link.download = "NeuroLab-feedback-" + record.createdAt.replace(/[:.]/g, "-") + ".json";
        link.textContent = downloadLabel;
        status.append(link);
        link.focus();
      }
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
