/**Assign a task directly from an employee's profile (manager/owner only).*/

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useCreateTask } from "@/features/tasks/hooks/tasks.queries";
import { toast } from "@/stores/ui";
import { todayIso } from "@/utils/format";

export function AssignTaskDialog({
  open,
  onClose,
  employeeId,
  employeeName,
  branchId,
}: {
  open: boolean;
  onClose: () => void;
  employeeId: string;
  employeeName: string;
  branchId?: string;
}) {
  const create = useCreateTask();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(todayIso());
  const [priority, setPriority] = useState("NORMAL");

  const close = () => {
    if (create.isPending) return;
    setTitle("");
    setDescription("");
    setDueDate(todayIso());
    setPriority("NORMAL");
    onClose();
  };

  const submit = async () => {
    if (!title.trim()) {
      toast.error("Vazifa nomini kiriting.");
      return;
    }
    if (!branchId) {
      toast.error("Xodimga filial biriktirilmagan.");
      return;
    }
    try {
      await create.mutateAsync({
        branch_id: branchId,
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        start_at: new Date().toISOString(),
        due_at: `${dueDate}T23:59:00`,
        assignees: [employeeId],
      });
      setTitle("");
      setDescription("");
      onClose();
    } catch {
      // Error toast is handled by useCreateTask.
    }
  };

  return (
    <Dialog open={open} onClose={close} title={`${employeeName} ga vazifa qo‘shish`}>
      <div className="space-y-4">
        <Field label="Vazifa nomi" htmlFor="assign-task-title">
          <Input
            id="assign-task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masalan: stollarni tartibga solish"
          />
        </Field>
        <Field label="Tavsif" htmlFor="assign-task-desc">
          <Textarea
            id="assign-task-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Muddat" htmlFor="assign-task-due">
            <Input
              id="assign-task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
          <Field label="Ustuvorlik" htmlFor="assign-task-priority">
            <Select
              id="assign-task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="LOW">Past</option>
              <option value="NORMAL">Oddiy</option>
              <option value="HIGH">Yuqori</option>
              <option value="URGENT">Shoshilinch</option>
            </Select>
          </Field>
        </div>
        <DialogFooter className="mt-0">
          <Button type="button" variant="secondary" onClick={close}>
            Bekor qilish
          </Button>
          <Button type="button" loading={create.isPending} onClick={() => void submit()}>
            Vazifani yaratish
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
}
