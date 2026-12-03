trigger OrderTrigger on Order (before insert) {
    OrderTriggerHandler.run(Trigger.new);
}
