import { useLocation, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, UserCog } from "lucide-react";
import { useGetPerson, useUpdatePerson, useDeletePerson } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const formSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  mobile: z.string().optional().nullable(),
});

type FormValues = z.infer<typeof formSchema>;

export default function PersonEdit() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const id = Number(params.id);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: person, isLoading } = useGetPerson(id, {
    query: { enabled: !!id, queryKey: ["/api/persons", id] }
  });
  
  const updatePerson = useUpdatePerson();
  const deletePerson = useDeletePerson();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      mobile: "",
    },
  });

  useEffect(() => {
    if (person) {
      form.reset({
        name: person.name,
        mobile: person.mobile || "",
      });
    }
  }, [person, form]);

  function onSubmit(values: FormValues) {
    updatePerson.mutate({ id, data: values }, {
      onSuccess: () => {
        toast({
          title: "Account updated",
          description: "Person details have been updated successfully.",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/persons", id] });
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        setLocation(`/persons/${id}`);
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: error.error || "Failed to update person.",
          variant: "destructive",
        });
      }
    });
  }

  function handleDelete() {
    deletePerson.mutate({ id }, {
      onSuccess: () => {
        toast({
          title: "Account deleted",
          description: "The account has been removed.",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/persons"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
        setLocation("/");
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: error.error || "Failed to delete person.",
          variant: "destructive",
        });
      }
    });
  }

  if (isLoading) {
    return <div className="p-10 flex justify-center"><div className="animate-pulse h-10 w-32 bg-muted rounded"></div></div>;
  }

  if (!person) {
    return <div className="p-10 text-center text-muted-foreground">Person not found</div>;
  }

  return (
    <div className="p-6 md:p-10 max-w-2xl mx-auto w-full pb-20">
      <Button variant="ghost" className="mb-6 -ml-4 text-muted-foreground" onClick={() => setLocation(`/persons/${id}`)}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Details
      </Button>

      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold tracking-tight flex items-center gap-3">
          <UserCog className="w-8 h-8 text-primary" />
          Edit Account
        </h1>
        <p className="text-muted-foreground mt-2">Update details for {person.name}.</p>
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

            <div className="pt-4 flex flex-col gap-4">
              <div className="flex gap-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setLocation(`/persons/${id}`)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={updatePerson.isPending}>
                  {updatePerson.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
              <div className="border-t border-border mt-4 pt-4 text-center">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/5 hover:text-destructive">
                      Delete Account
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently delete this person and all their associated transactions. This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        {deletePerson.isPending ? "Deleting..." : "Delete Account"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
