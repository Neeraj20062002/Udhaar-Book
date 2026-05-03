import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, UserPlus } from "lucide-react";
import { useCreatePerson } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useQueryClient } from "@tanstack/react-query";

const formSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  mobile: z.string().optional().nullable(),
});

type FormValues = z.infer<typeof formSchema>;

export default function PersonNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createPerson = useCreatePerson();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      mobile: "",
    },
  });

  function onSubmit(values: FormValues) {
    createPerson.mutate({ data: values }, {
      onSuccess: (person) => {
        toast({
          title: "Person added",
          description: `${person.name} has been added to your ledger.`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
        setLocation(`/persons/${person.id}`);
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: error.error || "Failed to add person.",
          variant: "destructive",
        });
      }
    });
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl mx-auto w-full pb-20">
      <Button variant="ghost" className="mb-6 -ml-4 text-muted-foreground" onClick={() => setLocation("/")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Dashboard
      </Button>

      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold tracking-tight flex items-center gap-3">
          <UserPlus className="w-8 h-8 text-primary" />
          Add New Person
        </h1>
        <p className="text-muted-foreground mt-2">Create a new ledger account to track transactions.</p>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 md:p-8 shadow-sm">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Full Name <span className="text-destructive">*</span></FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Rahul Kumar" className="bg-background" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="mobile"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Mobile Number <span className="text-muted-foreground font-normal">(Optional)</span></FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. +91 98765 43210" className="bg-background" {...field} value={field.value || ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-4 flex gap-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setLocation("/")}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={createPerson.isPending}>
                {createPerson.isPending ? "Creating..." : "Create Account"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
