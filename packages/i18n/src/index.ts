export type TranslationEntries = Record<string, string>;

export type TranslationCatalog = {
  locale: string;
  version: number;
  entries: TranslationEntries;
};

export { DEFAULT_WEB_CATALOGS } from './web-catalogs';

export function interpolate(template: string, values: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
}

export function translate(entries: TranslationEntries, key: string, values?: Record<string, string | number>) {
  return interpolate(entries[key] ?? key, values);
}

export function localizedApiError(message: string, locale: string, status?: number) {
  const normalized = message.trim().toLowerCase();
  const isVietnamese = locale.toLowerCase().startsWith('vi');
  const hasVietnameseText = /[\u00C0-\u024F\u1E00-\u1EFF]/u.test(message);
  if (hasVietnameseText) {
    return isVietnamese ? message : 'Something went wrong. Please try again.';
  }

  let english: string;
  let vietnamese: string;
  if (/failed to fetch|networkerror|fetch failed|socketexception|connection refused|timed out|failed host lookup/u.test(normalized)) {
    english = 'Could not connect to the server. Check your connection and try again.';
    vietnamese = 'Không thể kết nối với máy chủ. Hãy kiểm tra mạng rồi thử lại.';
  } else if (/vite_(?:admin_|recruiter_)?api_url is required/u.test(normalized)) {
    english = 'The service is not configured. Please contact support.';
    vietnamese = 'Dịch vụ chưa được cấu hình. Vui lòng liên hệ bộ phận hỗ trợ.';
  } else if (status === 401 && /invalid|credential|password|email/u.test(normalized)) {
    english = 'The email address or password is incorrect.';
    vietnamese = 'Email hoặc mật khẩu chưa chính xác.';
  } else if (status === 401) {
    english = 'Your session has expired. Please sign in again.';
    vietnamese = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  } else if (status === 403) {
    english = 'You do not have permission to perform this action.';
    vietnamese = 'Bạn không có quyền thực hiện thao tác này.';
  } else if (status === 404) {
    english = 'The requested information could not be found.';
    vietnamese = 'Không tìm thấy thông tin cần thiết.';
  } else if (status === 409) {
    english = 'This information has changed. Refresh and try again.';
    vietnamese = 'Thông tin vừa thay đổi. Hãy tải lại trang rồi thử lại.';
  } else if (status === 400 || status === 422) {
    english = 'Please check the information and try again.';
    vietnamese = 'Vui lòng kiểm tra thông tin rồi thử lại.';
  } else if (status === 429) {
    english = 'Too many requests. Wait a moment and try again.';
    vietnamese = 'Bạn thao tác quá nhanh. Hãy đợi một chút rồi thử lại.';
  } else if (status !== undefined && status >= 500) {
    english = 'The service is temporarily unavailable. Please try again later.';
    vietnamese = 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.';
  } else if (normalized.startsWith('request failed')) {
    english = 'Something went wrong. Please try again.';
    vietnamese = 'Đã xảy ra lỗi. Vui lòng thử lại.';
  } else {
    return message;
  }
  return isVietnamese ? vietnamese : english;
}
