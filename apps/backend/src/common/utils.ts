export const jsonStringify = (data: any) => {
  return JSON.stringify(data, (key, value) => {
    if (typeof value === 'bigint') {
      return value.toString();
    }
    return value;
  });
};

const defaultIsRetryableError = (error: any): boolean => {
  // Handle axios errors
  if (error?.response?.status) {
    return error.response.status === 429 || error.response.status >= 500;
  }

  // Handle standard HTTP errors
  if (error?.status) {
    return error.status === 429 || error.status >= 500;
  }

  return false;
};

export function splitMessage(message: string, maxLength = 4000): string[] {
  if (!message) {
    return [''];
  }
  const parts: string[] = [];
  const words = message.split(/(\s+)/); // разбиваем по пробелам, сохраняя пробелы
  let chunk = '';
  const ellipsis = '...';
  const ellipsisLength = ellipsis.length;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];

    // Проверка — если добавление слова превысит лимит
    const projectedLength =
      chunk.length +
      word.length +
      (parts.length > 0 ? ellipsisLength : 0) +
      (i < words.length - 1 ? ellipsisLength : 0);

    if (projectedLength > maxLength) {
      // Завершаем текущий блок
      if (parts.length > 0) {
        chunk = ellipsis + chunk; // добавляем ... в начало
      }
      if (i < words.length) {
        chunk += ellipsis; // добавляем ... в конец, если это не последняя часть
      }
      parts.push(chunk);
      chunk = word;
    } else {
      chunk += word;
    }
  }

  // Добавляем последний кусок
  if (chunk) {
    if (parts.length > 0) {
      chunk = ellipsis + chunk;
    }
    parts.push(chunk);
  }

  return parts;
}
export function withRetry<T>({
  operation,
  maxRetries = 3,
  initialDelay = 1000,
  factor = 2,
  jitter = 0.2,
  isRetryableError = defaultIsRetryableError,
}: {
  operation: () => Promise<T>;
  maxRetries?: number;
  initialDelay?: number;
  factor?: number;
  jitter?: number; // Jitter factor (20% randomness)
  isRetryableError?: (error: any) => boolean; // Default to retry 429 and 500+ errors
}): Promise<T> {
  return new Promise((resolve, reject) => {
    let attempt = 0;

    const execute = async () => {
      try {
        const result = await operation();
        resolve(result);
      } catch (error) {
        if (attempt < maxRetries && isRetryableError(error)) {
          const baseDelay = initialDelay * Math.pow(factor, attempt);
          const randomJitter = (Math.random() * 2 - 1) * jitter * baseDelay; // ±jitter%
          const delay = Math.max(0, baseDelay + randomJitter); // Ensure non-negative delay

          console.warn(`Retry attempt ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms...`);
          attempt++;
          setTimeout(execute, delay);
        } else {
          reject(error);
        }
      }
    };

    execute();
  });
}

export function toBoolean(value: string | boolean | undefined): boolean {
  if (typeof value === 'boolean') {
    return value;
  }
  return value === 'true';
}
