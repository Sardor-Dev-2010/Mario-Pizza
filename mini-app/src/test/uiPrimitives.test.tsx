/**Phase 1 shared primitives: page shell, tabs, pagination, fields and controls.*/

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Page, PageSection } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";

describe("Tabs", () => {
  const items = [
    { value: "a", label: "Birinchi" },
    { value: "b", label: "Ikkinchi" },
    { value: "c", label: "Uchinchi", disabled: true },
  ];

  it("exposes tab semantics and moves with arrow keys", () => {
    const onChange = vi.fn();
    render(<Tabs items={items} value="a" onChange={onChange} ariaLabel="Sinov" />);

    const first = screen.getByRole("tab", { name: "Birinchi" });
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(first).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Ikkinchi" })).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(first, { key: "ArrowRight" });

    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("wraps and skips disabled tabs", () => {
    const onChange = vi.fn();
    render(<Tabs items={items} value="b" onChange={onChange} />);

    fireEvent.keyDown(screen.getByRole("tab", { name: "Ikkinchi" }), { key: "ArrowRight" });

    expect(onChange).toHaveBeenCalledWith("a");
  });
});

describe("Field", () => {
  it("links the error to the control and hides the hint", () => {
    render(
      <Field label="Telefon" htmlFor="phone" hint="+998" error="Raqam noto‘g‘ri">
        <Input />
      </Field>,
    );

    const input = screen.getByLabelText("Telefon");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "phone-error");
    expect(screen.getByRole("alert")).toHaveTextContent("Raqam noto‘g‘ri");
    expect(screen.queryByText("+998")).not.toBeInTheDocument();
  });

  it("describes the control with the hint when valid", () => {
    render(
      <Field label="Telefon" htmlFor="phone" hint="+998">
        <Input />
      </Field>,
    );

    expect(screen.getByLabelText("Telefon")).toHaveAttribute("aria-describedby", "phone-hint");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("Pagination", () => {
  it("renders nothing when there is nothing to page", () => {
    const { container } = render(<Pagination page={1} hasNext={false} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("disables previous on the first page and advances", () => {
    const onChange = vi.fn();
    render(<Pagination page={1} hasNext onChange={onChange} />);

    expect(screen.getByRole("button", { name: /Oldingi/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Keyingi/ }));

    expect(onChange).toHaveBeenCalledWith(2);
  });
});

describe("Button", () => {
  it("blocks repeated submits while loading", () => {
    render(<Button loading>Saqlash</Button>);

    const button = screen.getByRole("button", { name: /Saqlash/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});

describe("SegmentedControl", () => {
  it("marks the active segment and reports changes", () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        ariaLabel="Filtr"
        value="all"
        onChange={onChange}
        options={[
          { value: "all", label: "Hammasi" },
          { value: "bonus", label: "Bonus", count: 2 },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "Hammasi" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /Bonus/ }));

    expect(onChange).toHaveBeenCalledWith("bonus");
  });
});

describe("Switch", () => {
  it("behaves as a labelled switch", () => {
    const onChange = vi.fn();
    render(<Switch id="notify" label="Bildirishnoma" checked={false} onChange={onChange} />);

    const control = screen.getByRole("switch", { name: "Bildirishnoma" });
    expect(control).not.toBeChecked();
    fireEvent.click(control);

    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("Tooltip", () => {
  it("describes its trigger", () => {
    render(
      <Tooltip content="Chiqish">
        <button type="button">Amal</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole("button", { name: "Amal" });
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Chiqish");
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
  });
});

describe("Page shell", () => {
  it("renders labelled sections with consistent rhythm", () => {
    render(
      <Page>
        <PageSection title="Xodimlar" description="Faol xodimlar">
          <p>Kontent</p>
        </PageSection>
      </Page>,
    );

    expect(screen.getByRole("region", { name: "Xodimlar" })).toBeInTheDocument();
    expect(screen.getByText("Faol xodimlar")).toBeInTheDocument();
  });
});
