import { isEmpty } from "./helpers";
import { i18n } from "./i18n";

/**
 * `children` is an i18n key, optionally followed by its interpolation values.
 */
export type FieldError = {
  href: string;
  children: [string, Record<string, string>?];
};

/**
 * Map of field name to its error, as produced by the validators in this file.
 */
export type ValidationErrors = Record<string, FieldError>;

export function hasValidationErrors(errors = {}) {
  return Object.keys(errors).length > 0;
}

export function validateNotEmpty(
  id: string,
  fieldName: string,
  key: string,
  value: string,
  existingErrors: ValidationErrors = {}
): ValidationErrors {
  const hasErrors = isEmpty(value);
  const errors = existingErrors;

  if (hasErrors) {
    errors[key] = {
      href: `#${id}`,
      children: [i18n("errors.field", { field: fieldName })],
    };
  }
  return errors;
}

export function validateName(
  id: string,
  fieldName: string,
  value: string,
  i18nProp?: any
): ValidationErrors {
  const translate = i18nProp ?? i18n;
  const namesIsEmpty = isEmpty(value);
  const nameHasErrors = /\s/g.test(value);
  const errors: ValidationErrors = {};
  if (nameHasErrors) {
    const message = translate
      ? translate("name.errors.whitespace")
      : "Name must not contain spaces";
    errors.name = {
      href: `#${id}`,
      children: [message],
    };
  } else if (namesIsEmpty) {
    const message = translate
      ? translate("errors.field", { field: fieldName })
      : "Enter Name";
    errors.name = {
      href: `#${id}`,
      children: [message],
    };
  }
  return errors;
}

export function validateTitle(
  id: string,
  value: string,
  i18nProp?: any
): ValidationErrors {
  const translate = i18nProp ?? i18n;
  const titleHasErrors = isEmpty(value);
  const errors: ValidationErrors = {};
  if (titleHasErrors) {
    const message = translate
      ? translate("errors.field", { field: "$t(title)" })
      : "Enter title";

    errors.title = {
      href: `#${id}`,
      children: [message],
    };
  }
  return errors;
}
