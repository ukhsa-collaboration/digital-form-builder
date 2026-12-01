# Contact details collection

The contact details collection displays mobile number, landline number and email
address fields. By default, a mobile number or email address is required;
providing a landline alone does not satisfy this rule.

Use `requireAnyOf` to require at least one of the listed fields, and
`requireAllOf` to require every listed field. When both are specified, both
rules must be satisfied. Field names must be `mobile_number`, `landline_number`
or `email_address`. Lists must be non-empty, contain no duplicates and not
overlap.

```json
{
  "name": "contact_details",
  "type": "ContactDetailsCollection",
  "title": "Contact details",
  "hint": "Provide at least one contact detail",
  "options": {
    "requireAnyOf": ["mobile_number", "landline_number", "email_address"],
    "customValidationMessages": {
      "any.required": "Provide a mobile number, landline number or email address"
    }
  },
  "schema": {}
}
```

For example, `requireAllOf: ["email_address"]` together with
`requireAnyOf: ["mobile_number", "landline_number"]` requires an email and
either phone number. If only one option is set, only that rule applies.
Setting `required` to `false` disables the cross-field requirement; any entered
contact detail must still have a valid format.
