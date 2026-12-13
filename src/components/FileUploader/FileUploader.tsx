import { FC, useState } from "react";
import { Box, Button, Grid, Typography } from "@mui/material";

import { useUploadFile } from "../../hooks/Files/useUploadFile";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { FileInput } from "../FileInput/FileInput";

type FileUploaderProps = {
  uploadDirectory: string;
  onSubmit: (fileKeys: string[]) => void | Promise<void>;
  disabled?: boolean;
};

export const FileUploader: FC<FileUploaderProps> = ({
  uploadDirectory,
  onSubmit,
  disabled = false,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const { uploadFile, loading, error } = useUploadFile();

  const busy = loading || submitting;

  const handleUpload = async () => {
    if (disabled || busy || files.length === 0) {
      return;
    }

    setSubmitting(true);

    try {
      const newKeys: string[] = [];

      for (const file of files) {
        const key = `uploads/${uploadDirectory}/${Date.now()}-${file.name}`;

        await uploadFile({
          file,
          path: key,
        });

        newKeys.push(key);
      }

      await onSubmit(newKeys);

      setFiles([]);
    } catch {
      // Upload errors are managed by the upload hook.
    } finally {
      setSubmitting(false);
    }
  };

  const selectFileHandler = (newFiles: File[]) => {
    if (disabled || busy) {
      return;
    }

    setFiles([...newFiles]);
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Upload Files
      </Typography>

      <Grid container spacing={2} alignItems="center">
        <Grid size={12}>
          <FileInput
            value={files}
            onChange={selectFileHandler}
            disabled={disabled || busy}
          />
        </Grid>

        <Grid>
          <Button
            type="button"
            loading={busy}
            variant="contained"
            onClick={handleUpload}
            disabled={disabled || busy || files.length === 0}
          >
            Upload
          </Button>
        </Grid>

        {error && (
          <Grid size={12}>
            <ErrorMessage code={error} />
          </Grid>
        )}
      </Grid>
    </Box>
  );
};
