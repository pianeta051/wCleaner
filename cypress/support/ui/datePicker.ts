import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

export const getDateField = (label: string | RegExp) =>
  cy.findByRole("group", {
    name: label,
  });

export const openDatePicker = (label: string | RegExp) =>
  getDateField(label)
    .findByRole("button", {
      name: /choose date|change date/i,
    })
    .click();

export const setDate = (label: string | RegExp, value: string) => {
  const targetDate = dayjs(value, "DD/MM/YYYY", true);

  if (!targetDate.isValid()) {
    throw new Error(`Invalid date: ${value}. Expected DD/MM/YYYY.`);
  }

  openDatePicker(label);

  cy.get(".MuiPickersCalendarHeader-switchViewButton")
    .filter(":visible")
    .click();

  cy.get(".MuiYearCalendar-root")
    .filter(":visible")
    .findByRole("radio", {
      name: String(targetDate.year()),
      exact: true,
    })
    .click();

  cy.get(".MuiPickersCalendarHeader-label")
    .filter(":visible")
    .invoke("text")
    .then((text) => {
      const currentDate = dayjs(text, "MMMM YYYY", true);
      expect(currentDate.isValid()).to.equal(true);

      const difference = targetDate.month() - currentDate.month();

      const direction = difference < 0 ? /previous month/i : /next month/i;

      for (let index = 0; index < Math.abs(difference); index++) {
        cy.findByRole("button", {
          name: direction,
        }).click();
      }
    });

  cy.get(".MuiDayCalendar-monthContainer")
    .filter(":visible")
    .findByRole("gridcell", {
      name: String(targetDate.date()),
      exact: true,
    })
    .click();
};

export const clearDate = (label: string | RegExp) =>
  getDateField(label)
    .findByRole("spinbutton", {
      name: /day/i,
    })
    .click()
    .type("{backspace}");

export const assertEmptyDate = (label: string | RegExp) => {
  const sections = [/day/i, /month/i, /year/i];

  sections.forEach((name) => {
    getDateField(label)
      .findByRole("spinbutton", { name })
      .should("not.have.attr", "aria-valuenow");
  });
};

export const assertDateInputValue = (inputName: string, value: string) =>
  cy.get(`input[name="${inputName}"]`).should("have.value", value);
