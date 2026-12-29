import { getUrl, uploadData, remove } from "aws-amplify/storage";

export const STORAGE_API_URL = import.meta.env.VITE_STORAGE_API_URL;

export const uploadFile = async (file: File, path: string): Promise<string> => {
  try {
    if (STORAGE_API_URL) {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("key", path);

      const response = await fetch(`${STORAGE_API_URL}/files`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw "INTERNAL_ERROR";
      }

      return path;
    }

    const uploadTask = uploadData({
      key: path,
      data: file,
      options: {
        accessLevel: "guest",
      },
    });

    await uploadTask.result;

    return path;
  } catch {
    throw "INTERNAL_ERROR";
  }
};

export const getFileUrl = async (key: string): Promise<string> => {
  try {
    if (STORAGE_API_URL) {
      const params = new URLSearchParams({ key });

      const url = `${STORAGE_API_URL}/files/url?${params}`;

      console.log("[Storage] Request URL:", url);

      const response = await fetch(url);

      console.log("[Storage] Response status:", response.status);

      if (!response.ok) {
        throw new Error(`Storage HTTP error: ${response.status}`);
      }

      const data = await response.json();

      console.log("[Storage] Response data:", data);

      if (typeof data?.url !== "string" || !data.url) {
        throw new Error("Invalid storage response");
      }

      return data.url;
    }

    const response = await getUrl({ key });

    return response.url.toString();
  } catch (error) {
    if (STORAGE_API_URL) {
      console.error("[Storage] Original error:", error);

      throw error;
    }

    throw "INTERNAL_ERROR";
  }
};

export const deleteFile = async (key: string): Promise<void> => {
  try {
    if (STORAGE_API_URL) {
      const params = new URLSearchParams({ key });

      const response = await fetch(`${STORAGE_API_URL}/files?${params}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw "INTERNAL_ERROR";
      }

      return;
    }

    await remove({
      key,
      options: {
        accessLevel: "guest",
      },
    });
  } catch {
    throw "INTERNAL_ERROR";
  }
};
