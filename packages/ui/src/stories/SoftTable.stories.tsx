import type { Meta, StoryObj } from "@storybook/react";
import {
  SoftTable,
  SoftTableBody,
  SoftTableCell,
  SoftTableHead,
  SoftTableHeaderCell,
  SoftTableRow,
} from "../components/SoftTable";

const ROWS = [
  ["26/10/2026", "+88.549.234", "↑ 1367", "42.411.219.783"],
  ["25/10/2026", "—", "1366", "42.322.670.549"],
  ["24/10/2026", "—", "1366", "42.322.670.549"],
  ["21/10/2026", "+86.508.738", "↑ 1366", "42.236.161.811"],
];

const meta: Meta = {
  title: "Data/SoftTable",
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj;

export const XpDiary: Story = {
  render: () => (
    <div className="rounded-[32px] bg-paper-2 p-6">
      <SoftTable>
        <SoftTableHead>
          <tr>
            <SoftTableHeaderCell>Data</SoftTableHeaderCell>
            <SoftTableHeaderCell align="right">XP ganha</SoftTableHeaderCell>
            <SoftTableHeaderCell align="right">Level</SoftTableHeaderCell>
            <SoftTableHeaderCell align="right">XP total</SoftTableHeaderCell>
          </tr>
        </SoftTableHead>
        <SoftTableBody>
          {ROWS.map(([date, gain, level, total]) => (
            <SoftTableRow key={date}>
              <SoftTableCell>{date}</SoftTableCell>
              <SoftTableCell align="right" className="font-medium">
                {gain}
              </SoftTableCell>
              <SoftTableCell align="right">{level}</SoftTableCell>
              <SoftTableCell align="right" className="text-ink-2">
                {total}
              </SoftTableCell>
            </SoftTableRow>
          ))}
        </SoftTableBody>
      </SoftTable>
    </div>
  ),
};
