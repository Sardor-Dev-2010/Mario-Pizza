/**Legacy /schedules URL redirects to /shifts instead of rendering a duplicate page.*/

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { ScheduleAlias } from "@/app/router/ScheduleAlias";

function renderAlias(panel: "owner" | "manager") {
  return render(
    <MemoryRouter initialEntries={[`/${panel}/schedules`]}>
      <Routes>
        <Route path={`/${panel}/schedules`} element={<ScheduleAlias panel={panel} />} />
        <Route path={`/${panel}/shifts`} element={<div>Smenalar sahifasi</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("schedules alias", () => {
  it.each(["owner", "manager"] as const)("redirects %s schedules to shifts", async (panel) => {
    renderAlias(panel);
    expect(await screen.findByText("Smenalar sahifasi")).toBeInTheDocument();
  });
});
