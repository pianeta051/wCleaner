export type MockOptions = {
  statusCode?: number;
  delay?: number;
  alias?: string;
  error?: string;
};

export const isSuccessfulResponse = (statusCode: number): boolean =>
  statusCode >= 200 && statusCode < 300;
