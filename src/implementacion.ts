// Paso 1. Calcular el rendimiento de un usuario.
// Destino: src/utils/userJobPerformance.ts. Sustituye su contenido.
// Copia el bloque desde el import. En el destino usa "../types/types".
//
// El llamador entrega los trabajos del periodo y el sub del usuario.
// El informe conserva el detalle para que el panel y el Excel usen los mismos datos.
// Los importes se calculan en peniques. Divide por 100 al mostrar o exportar.
// Jobs y el informe detallado miden el trabajo por número de servicios.
// La previsión incluye los pendientes con fecha de hoy o posterior.
// La tasa de finalización se calcula sobre los trabajos activos del periodo.

import dayjs from "dayjs";
import type { Job } from "./types/types";

export const getJobPerformance = (
  jobs: Job[],
  userSub: string,
  today = dayjs().format("YYYY-MM-DD")
) => {
  const rows = jobs
    .filter((job) => job.assignedTo?.sub === userSub)
    .map((job) => {
      const status = job.status ?? "pending";
      const completed = status === "completed";
      const cancelled = status === "cancelled";
      const scheduled = status === "pending" && job.date >= today;
      const overdue = status === "pending" && job.date < today;
      const paid =
        !cancelled &&
        job.paymentMethod !== undefined &&
        job.paymentMethod !== "none";
      const pricePence = Math.round(job.price * 100);

      return {
        job,
        status,
        scheduled,
        overdue,
        forecastPence: scheduled ? pricePence : 0,
        generatedPence: completed ? pricePence : 0,
        collectedPence: paid ? pricePence : 0,
        outstandingPence: completed && !paid ? pricePence : 0,
      };
    });

  const totals = {
    assignedJobs: rows.length,
    completedJobs: 0,
    pendingJobs: 0,
    scheduledJobs: 0,
    overdueJobs: 0,
    cancelledJobs: 0,
    forecastPence: 0,
    generatedPence: 0,
    collectedPence: 0,
    outstandingPence: 0,
  };

  for (const row of rows) {
    if (row.status === "completed") totals.completedJobs += 1;
    if (row.status === "pending") totals.pendingJobs += 1;
    if (row.status === "cancelled") totals.cancelledJobs += 1;
    if (row.scheduled) totals.scheduledJobs += 1;
    if (row.overdue) totals.overdueJobs += 1;

    totals.forecastPence += row.forecastPence;
    totals.generatedPence += row.generatedPence;
    totals.collectedPence += row.collectedPence;
    totals.outstandingPence += row.outstandingPence;
  }

  const activeJobs = totals.completedJobs + totals.pendingJobs;
  const completionRate =
    activeJobs > 0 ? totals.completedJobs / activeJobs : null;

  return {
    rows,
    totals,
    completionRate,
  };
};

/*
Paso 2. Mostrar trabajos completados en Jobs → Users.
Destino: src/components/JobCalendarColorLegend/JobCalendarColorLegend.tsx.

1. Conserva el import actual de JobAssignation. Borra el bloque comentado
   de usersWithColors. Deja las declaraciones de abajo una sola vez.
   Elimina usersWithJobCounts y todo su bucle, que quedaron del borrador anterior.

  const isAdmin = isInGroup("Admin");

  const usersWithColors = jobs
    .map((job) => job.assignedTo)
    .filter((user): user is JobAssignation => !!user)
    .filter(
      (user, index, self) =>
        index === self.findIndex((assignedUser) => assignedUser.sub === user.sub)
    );

  const completedJobs = jobs.filter((job) => job.status === "completed");

2. En la rama de Users, conserva la fila Job Canceled. Sustituye el bloque
   que recorre la lista de usuarios dentro de LegendList por el siguiente.

            {usersWithColors.map((user) => {
              const completedCount = completedJobs.filter(
                (job) => job.assignedTo?.sub === user.sub
              ).length;

              return (
                <ListItem alignItems="flex-start" disablePadding key={user.sub}>
                  <ListItemIcon>
                    {user.color ? <UserColor color={user.color} /> : null}
                  </ListItemIcon>
                  <ListItemText
                    primary={user.name || user.email || "User Deleted"}
                    secondary={
                      completedCount === 1
                        ? "1 job completed"
                        : `${completedCount} jobs completed`
                    }
                  />
                </ListItem>
              );
            })}

La leyenda muestra el color recibido en assignedTo.color, igual que el
calendario en la vista Users. Como en UsersTable, omite el círculo cuando
no se recibe un color y conserva el nombre y el recuento del usuario.

Para verificarlo, comprueba dos usuarios con colores distintos en Users y
compara esos colores con Jobs → Users. Si ambos tienen color en Users y
salen sin círculo en Jobs, comprueba assignedTo.color en la respuesta de
GET /jobs para esos dos usuarios en la pestaña Network.
*/

/*
Paso 2.1. Usar los colores configurados en Users para Jobs.

1. En src/hooks/Users/useUsers.ts, sustituye la declaración de useUsers
   y su llamada a useSWR por este bloque. Conserva el return existente.

export const useUsers = (enabled = true) => {
  const { data, isLoading, error, mutate } = useSWR<
    User[],
    Error,
    readonly [string]
  >(enabled ? ["users"] : null, async ([_operation]) => getUsers());

2. En src/pages/admin/Jobs/Jobs.tsx, añade estos imports.

import { useAuth } from "../../../context/AuthContext";
import { useUsers } from "../../../hooks/Users/useUsers";

3. En JobsPage, justo después de useJobs y antes de updateCalendarUrl,
   añade este bloque. Busca por el ID del usuario y utiliza el color que
   ya se muestra en la tabla Users.

  const { isInGroup } = useAuth();
  const showUserColors = isInGroup("Admin") && legendView === "users";
  const { users } = useUsers(showUserColors);

  const calendarJobs = useMemo(() => {
    if (!showUserColors || !users.length) return jobs;

    return jobs.map((job) => {
      const { assignedTo } = job;
      if (!assignedTo) return job;

      const user = users.find((user) => user.id === assignedTo.sub);
      if (!user?.color) return job;

      return {
        ...job,
        assignedTo: { ...assignedTo, color: user.color },
      };
    });
  }, [jobs, showUserColors, users]);

4. En el JSX de JobsPage, cambia jobs={jobs} por jobs={calendarJobs}
   tanto en <JobCalendars> como en <JobCalendarColorLegend>.

Para probarlo, confirma que dos usuarios con trabajos en el mismo periodo
tienen colores distintos en la tabla Users. En Jobs, pulsa Users y verifica
que cada círculo y los trabajos activos de ese usuario toman su color.
Si los dos usuarios tienen el mismo color guardado, configura un color
distinto en Users para distinguirlos.
*/
