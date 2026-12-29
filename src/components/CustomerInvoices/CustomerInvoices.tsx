import { FC } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Tooltip,
  Typography,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import { Link as RouterLink } from "react-router-dom";
import dayjs from "dayjs";

import { useCustomerInvoices } from "../../hooks/Invoices/useCustomerInvoices";

type Props = {
  customerId: string;
  customerSlug: string;
};

export const CustomerInvoices: FC<Props> = ({ customerId, customerSlug }) => {
  const { invoices, loading, error, moreToLoad, loadMore, loadingMore } =
    useCustomerInvoices(customerId);

  if (loading) {
    return <CircularProgress aria-label="Loading invoices" />;
  }

  if (error) {
    return <Alert severity="error">Could not load invoices</Alert>;
  }

  return (
    <>
      <Typography variant="h4" gutterBottom mb={3}>
        Invoices
      </Typography>

      {!invoices.length ? (
        <Alert severity="info">No invoices found.</Alert>
      ) : (
        <>
          <List aria-label="Customer invoices">
            {invoices.map((invoice) => {
              const invoiceUrl =
                `/admin/customers/${customerSlug}` +
                `/jobs/${invoice.jobId}/invoice`;

              return (
                <ListItem
                  key={invoice.jobId}
                  disablePadding
                  secondaryAction={
                    <Tooltip title="Download invoice">
                      <IconButton
                        edge="end"
                        component="a"
                        href={invoiceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Download invoice ${invoice.invoiceNumber}`}
                        color="primary"
                      >
                        <DownloadIcon />
                      </IconButton>
                    </Tooltip>
                  }
                >
                  <ListItemButton
                    component={RouterLink}
                    to={invoiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open invoice ${invoice.invoiceNumber}`}
                  >
                    <ListItemText
                      primary={invoice.invoiceNumber}
                      secondary={dayjs(invoice.date).format("DD MMM YYYY")}
                    />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>

          {moreToLoad && (
            <Button
              type="button"
              variant="outlined"
              onClick={loadMore}
              loading={loadingMore}
              disabled={loadingMore}
            >
              Load more
            </Button>
          )}
        </>
      )}
    </>
  );
};
