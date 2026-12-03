import { LightningElement, wire } from "lwc";
import { getRecord } from "lightning/uiRecordApi";

export default class RecordCard extends LightningElement {
  @wire(getRecord, { recordId: "$recordId" })
  wired(result) {
    if (result.error) {
      this.record = undefined;
    } else {
      this.record = result.data;
    }
  }
}
