import {
  Alert,
  Box,
  Grid,
  IconButton,
  Link,
  Skeleton,
  Snackbar,
  Typography,
} from "@mui/material";

import { FC, useEffect, useState } from "react";

import DeleteIcon from "@mui/icons-material/Delete";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";

import { FileUploader } from "../FileUploader/FileUploader";
import { Customer } from "../../types/types";
import { getFileUrl } from "../../services/files";
import { BoxField, StyledImage } from "./CustomerFiles.style";

import { useReplaceCustomerFiles } from "../../hooks/Customers/files/useReplaceCustomerFiles";
import { useDeleteFile } from "../../hooks/Files/useDeleteFile";

type CustomerFilesProps = {
  customer: Customer;
  jobId?: string;
};

type CustomerFile = {
  key: string;
  url: string | null;
};

type FileMetadata = {
  fileLabel: string;
  dateLabel?: string;
};

const EMPTY_FILE_KEYS: string[] = [];

const isImageFile = (key: string): boolean =>
  /\.(jpg|jpeg|png|gif|bmp|webp|svg)$/i.test(key);

const getFileMetadata = (key: string): FileMetadata => {
  const fileName = key.split("/").pop() || key;

  const match = fileName.match(/^(\d+)-(.+)$/);

  if (!match) {
    return {
      fileLabel: fileName,
    };
  }

  const [, timestamp, fileLabel] = match;

  const date = new Date(Number(timestamp));

  if (Number.isNaN(date.getTime())) {
    return {
      fileLabel: fileName,
    };
  }

  return {
    fileLabel,
    dateLabel: date.toLocaleDateString("en-GB"),
  };
};

export const CustomerFiles: FC<CustomerFilesProps> = ({ customer, jobId }) => {
  const fileKeys = customer.fileUrls ?? EMPTY_FILE_KEYS;

  const [files, setFiles] = useState<CustomerFile[]>([]);
  const [loadingUrls, setLoadingUrls] = useState(fileKeys.length > 0);

  const [processing, setProcessing] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { replaceFiles, loading: replacing } = useReplaceCustomerFiles(
    customer.id,
    customer.slug,
    jobId
  );

  const { deleteFile, loading: deleting } = useDeleteFile();

  const busy = processing || replacing || deleting;

  useEffect(() => {
    let active = true;

    setFiles([]);

    if (fileKeys.length === 0) {
      setLoadingUrls(false);

      return () => {
        active = false;
      };
    }

    setLoadingUrls(true);

    const fetchSignedUrls = async () => {
      const results = await Promise.allSettled(
        fileKeys.map(async (key) => ({
          key,
          url: await getFileUrl(key),
        }))
      );

      if (!active) {
        return;
      }

      const resolvedFiles = results.map((result, index): CustomerFile => {
        if (result.status === "fulfilled") {
          return result.value;
        }

        return {
          key: fileKeys[index],
          url: null,
        };
      });

      setFiles(resolvedFiles);
      setLoadingUrls(false);
    };

    void fetchSignedUrls();

    return () => {
      active = false;
    };
  }, [customer.id, fileKeys]);

  const addFileHandler = async (newKeys: string[]): Promise<void> => {
    if (newKeys.length === 0) {
      return;
    }

    setErrorMessage(null);
    setProcessing(true);

    try {
      await replaceFiles([...fileKeys, ...newKeys]);
    } catch (error) {
      setErrorMessage("File upload failed");

      throw error;
    } finally {
      setProcessing(false);
    }
  };

  const deleteFileHandler = async (key: string): Promise<void> => {
    if (busy || !fileKeys.includes(key)) {
      return;
    }

    setErrorMessage(null);
    setProcessing(true);

    try {
      await deleteFile(key);

      const remainingKeys = fileKeys.filter((fileKey) => fileKey !== key);

      await replaceFiles(remainingKeys);

      setFiles((currentFiles) =>
        currentFiles.filter((file) => file.key !== key)
      );
    } catch {
      setErrorMessage("File deletion failed");
    } finally {
      setProcessing(false);
    }
  };

  const uploadDirectory = `customers/${customer.id}`;

  return (
    <Grid container>
      <Grid size={12}>
        <FileUploader
          uploadDirectory={uploadDirectory}
          onSubmit={addFileHandler}
          disabled={busy}
        />

        <Grid container spacing={2} sx={{ mt: 2 }}>
          {loadingUrls || busy ? (
            <Grid size={12}>
              <Box role="status" aria-label="Loading files" aria-busy="true">
                <Grid container spacing={2}>
                  {[0, 1, 2].map((index) => (
                    <Grid
                      key={index}
                      size={{
                        xs: 12,
                        sm: 6,
                        md: 4,
                      }}
                    >
                      <Skeleton
                        variant="rectangular"
                        width="100%"
                        height={200}
                        sx={{ borderRadius: 2 }}
                      />
                    </Grid>
                  ))}
                </Grid>
              </Box>
            </Grid>
          ) : files.length === 0 ? (
            <Grid size={12}>
              <Typography variant="body2" color="text.secondary">
                No files uploaded
              </Typography>
            </Grid>
          ) : (
            files.map(({ key, url }) => {
              const { fileLabel, dateLabel } = getFileMetadata(key);

              const preview =
                url && isImageFile(key) ? (
                  <StyledImage src={url} alt={fileLabel} />
                ) : (
                  <BoxField aria-label="File">
                    <InsertDriveFileIcon fontSize="large" />
                  </BoxField>
                );

              return (
                <Grid
                  key={key}
                  size={{
                    xs: 12,
                    sm: 6,
                    md: 4,
                  }}
                >
                  <Box
                    role="group"
                    aria-label={fileLabel}
                    sx={{
                      position: "relative",
                      p: 1,
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 2,
                      height: "100%",
                    }}
                  >
                    {url ? (
                      <Link
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        underline="none"
                        aria-label={`Open ${fileLabel}`}
                        sx={{
                          display: "block",
                        }}
                      >
                        {preview}
                      </Link>
                    ) : (
                      preview
                    )}

                    <IconButton
                      type="button"
                      size="small"
                      aria-label={`Delete ${fileLabel}`}
                      disabled={busy}
                      onClick={() => {
                        void deleteFileHandler(key);
                      }}
                      sx={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                        bgcolor: "background.paper",
                        boxShadow: 1,
                        "&:hover": {
                          bgcolor: "error.main",
                          color: "error.contrastText",
                        },
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>

                    <Box sx={{ mt: 1 }}>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          overflowWrap: "anywhere",
                        }}
                      >
                        {fileLabel}
                      </Typography>

                      {dateLabel && (
                        <Typography variant="caption" color="text.secondary">
                          Uploaded: {dateLabel}
                        </Typography>
                      )}

                      {!url && (
                        <Typography variant="body2" color="error">
                          File unavailable
                        </Typography>
                      )}
                    </Box>
                  </Box>
                </Grid>
              );
            })
          )}
        </Grid>
      </Grid>

      <Snackbar
        open={errorMessage !== null}
        autoHideDuration={3000}
        onClose={() => setErrorMessage(null)}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity="error"
          onClose={() => setErrorMessage(null)}
          sx={{ width: "100%" }}
        >
          {errorMessage}
        </Alert>
      </Snackbar>
    </Grid>
  );
};
