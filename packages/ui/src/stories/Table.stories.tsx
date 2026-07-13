import type { Meta, StoryObj } from "@storybook/react";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/Table";

const meta: Meta = {
  title: "Components/Table",
};

export default meta;

export const Default: StoryObj = {
  render: () => (
    <TableContainer className="max-w-[600px]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[40px]">#</TableHead>
            <TableHead>Character</TableHead>
            <TableHead>World</TableHead>
            <TableHead className="text-right">XP Gained</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-mono text-[11px] text-ink-4">
              1
            </TableCell>
            <TableCell className="font-medium text-ink">Janes Bond</TableCell>
            <TableCell className="text-[12px] text-ink-3">Antica</TableCell>
            <TableCell className="font-mono text-[12px] text-ink-2 font-medium text-right">
              +2.15B
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell className="font-mono text-[11px] text-ink-4">
              2
            </TableCell>
            <TableCell className="font-medium text-ink">Brzerkr</TableCell>
            <TableCell className="text-[12px] text-ink-3">Secura</TableCell>
            <TableCell className="font-mono text-[12px] text-ink-2 font-medium text-right">
              +866M
            </TableCell>
          </TableRow>
          <TableRow highlighted>
            <TableCell className="font-mono text-[11px]">3</TableCell>
            <TableCell className="font-medium">Fraanco</TableCell>
            <TableCell className="text-[12px] opacity-80">Antica</TableCell>
            <TableCell className="font-mono text-[12px] font-medium text-right">
              +840M
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TableContainer>
  ),
};
