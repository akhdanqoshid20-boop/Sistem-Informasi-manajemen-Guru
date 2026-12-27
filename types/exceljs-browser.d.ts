// Build khusus peramban, tanpa modul Node yang tidak kita pakai.
declare module "exceljs/dist/exceljs.min.js" {
  import ExcelJS from "exceljs";
  export default ExcelJS;
}
