import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ComponentCreate } from "../ComponentCreate";
import { ComponentContextProvider } from "../../../reducers/component";
import { DataContext } from "../../../context";
import { DetailsComponent, FormDefinition } from "@xgovformbuilder/model";

describe("ComponentCreate:", () => {
  const data = ({
    pages: [{ path: "/1", title: "", controller: "", section: "" }],
    lists: [],
    sections: [],
    startPage: "",
  } as unknown) as FormDefinition;

  const page = { path: "/1" };

  const WrappingComponent = ({
    dataValue = { data, save: jest.fn() },
    componentValue,
    children,
  }) => {
    return (
      <DataContext.Provider value={dataValue}>
        <ComponentContextProvider {...componentValue}>
          {children}
        </ComponentContextProvider>
      </DataContext.Provider>
    );
  };

  test("Selecting a component type should display the component edit form", async () => {
    // - when
    const { getByText } = render(
      <WrappingComponent componentValue={false}>
        <ComponentCreate page={page} />
      </WrappingComponent>
    );

    expect(screen.queryByLabelText("Title")).toBeNull();
    userEvent.click(getByText("Details"));

    // - then
    const editForm = await screen.findByLabelText("Title");
    expect(editForm).toBeInTheDocument();
  });

  test("Should store the populated component and call callback on submit", async () => {
    // - when
    const spy = jest.fn();
    const { container, getByText } = render(
      <WrappingComponent dataValue={{ data, save: spy }} componentValue={false}>
        <ComponentCreate page={page} />
      </WrappingComponent>
    );

    userEvent.click(getByText("Details"));

    const titleInput = await screen.findByLabelText("Title");
    const contentTextArea = container.querySelector(
      "#field-content"
    ) as HTMLTextAreaElement;
    const saveBtn = screen.getByRole("button", { name: "Save" });

    userEvent.type(titleInput, "Details");
    userEvent.type(contentTextArea, "content");
    userEvent.click(saveBtn);

    // - then
    const updatedData = spy.mock.calls[0][0];

    const newDetailsComp = updatedData.pages[0]
      .components?.[0] as DetailsComponent;
    expect(newDetailsComp.type).toEqual("Details");
    expect(newDetailsComp.title).toEqual("Details");
    expect(newDetailsComp.content).toEqual("content");
  });

  test("Should have functioning 'Back to create component list' link", () => {
    // - when
    const { getByText, queryByTestId } = render(
      <WrappingComponent componentValue={false}>
        <ComponentCreate page={page} />
      </WrappingComponent>
    );
    const backBtnTxt = "Back to create component list";

    expect(queryByTestId("component-create-list")).toBeInTheDocument();

    userEvent.click(getByText("Details"));

    // - then
    expect(queryByTestId("component-create-list")).toBeNull();
    expect(getByText(backBtnTxt)).toBeInTheDocument();

    userEvent.click(getByText(backBtnTxt));

    expect(queryByTestId("component-create-list")).toBeInTheDocument();
    expect(screen.queryByText(backBtnTxt)).toBeNull();
  });

  test("Should display ErrorSummary when validation fails", async () => {
    // - when
    const { getByText, queryByRole } = render(
      <WrappingComponent componentValue={false}>
        <ComponentCreate page={page} />
      </WrappingComponent>
    );

    expect(queryByRole("alert")).toBeNull();

    userEvent.click(getByText("Details"));
    await screen.findByLabelText("Title");
    userEvent.click(screen.getByRole("button", { name: "Save" }));

    // - then
    expect(queryByRole("alert")).toBeInTheDocument();
  });
});
