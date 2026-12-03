public with sharing class SystemMode {
    public void read() {
        List<Account> rows = [SELECT Id FROM Account WITH SYSTEM_MODE];
    }
}
