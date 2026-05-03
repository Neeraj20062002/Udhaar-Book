import { useLocation, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Receipt } from "lucide-react";
import { useCreateTransaction, useGetPerson } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useQueryClient } from "@tanstack/react-query";

const formSchema = z.object({
  amount: z.coerce.number().positive("Amount must be positive"),
  type: z.enum(["given", "received"]),
  paymentMethod: z.enum(["cash", "upi", "bank", "other"]),
  transactionDate: z.string().min(1, "Date is required"),
  dueDate: z.string().optional().nullable(),
  status: z.enum(["pending", "completed"]),
  note: z.string().optional().nullable(),
});

type FormValues = z.infer<typeof formSchema>;

export default function TransactionNew() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const personId = Number(params.id);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: person } = useGetPerson(personId, {
    query: { enabled: !!personId, queryKey: ["/api/persons", personId] }
  });

  const createTransaction = useCreateTransaction();

  const today = new Date().toISOString().split('T')[0];

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: 0,
      type: "given",
      paymentMethod: "cash",
      transactionDate: today,
      dueDate: "",
      status: "completed",
      note: "",
    },
  });

  function onSubmit(values: FormValues) {
    createTransaction.mutate({ 
      data: { ...values, personId, dueDate: values.dueDate || null } 
    }, {
      onSuccess: () => {
        toast({
          title: "Entry added",
          description: "The ledger has been updated successfully.",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/persons", personId] });
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
        setLocation(`/persons/${personId}`);
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: error.error || "Failed to add entry.",
          variant: "destructive",
        });
      }
    });
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl mx-auto w-full pb-20">
      <Button variant="ghost" className="mb-6 -ml-4 text-muted-foreground" onClick={() => setLocation(`/persons/${personId}`)}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Details
      </Button>

      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold tracking-tight flex items-center gap-3">
          <Receipt className="w-8 h-8 text-primary" />
          Add Entry
        </h1>
        <p className="text-muted-foreground mt-2">
          Recording entry for <span className="font-semibold text-foreground">{person?.name || "..."}</span>
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 md:p-8 shadow-sm">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            
            <div className="p-4 bg-muted/50 rounded-lg border border-border mb-6">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel className="text-base font-serif font-semibold">What happened?</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="grid grid-cols-2 gap-4"
                      >
                        <FormItem>
                          <FormControl>
                            <RadioGroupItem value="given" className="peer sr-only" />
                          </FormControl>
                          <FormLabel className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-destructive peer-data-[state=checked]:bg-destructive/5 cursor-pointer">
                            <span className="text-lg font-semibold text-destructive mb-1">I Gave</span>
                            <span className="text-xs text-muted-foreground font-normal">Money went out</span>
                          </FormLabel>
                        </FormItem>
                        <FormItem>
                          <FormControl>
                            <RadioGroupItem value="received" className="peer sr-only" />
                          </FormControl>
                          <FormLabel className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-success peer-data-[state=checked]:bg-success/5 cursor-pointer">
                            <span className="text-lg font-semibold text-success mb-1">I Received</span>
                            <span className="text-xs text-muted-foreground font-normal">Money came in</span>
                          </FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">₹</span>
                        <Input type="number" min="0" step="0.01" className="pl-8 text-lg font-semibold bg-background" {...field} />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Method <span className="text-destructive">*</span></FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-background">
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="bank">Bank Transfer</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="transactionDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input type="date" className="bg-background" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due Date <span className="text-muted-foreground font-normal">(Optional)</span></FormLabel>
                    <FormControl>
                      <Input type="date" className="bg-background" {...field} value={field.value || ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Status <span className="text-destructive">*</span></FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="completed">Paid / Completed</SelectItem>
                      <SelectItem value="pending">Not yet paid</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note / Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="What was this for?" 
                      className="resize-none bg-background" 
                      {...field} 
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-4 flex gap-4 border-t border-border mt-8">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setLocation(`/persons/${personId}`)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={createTransaction.isPending}>
                {createTransaction.isPending ? "Saving..." : "Save Entry"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
