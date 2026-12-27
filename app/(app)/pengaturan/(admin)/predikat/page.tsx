import type { Metadata } from "next";
import { getPredicates, getSchool } from "@/services/reference";
import { PredicateForm } from "./predicate-form";

export const metadata: Metadata = { title: "KKM dan predikat" };

export default async function PredicatesPage() {
  const [school, predicates] = await Promise.all([getSchool(), getPredicates()]);
  return <PredicateForm key={JSON.stringify(predicates)} passing={school.passing_grade} predicates={predicates} />;
}
