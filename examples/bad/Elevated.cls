public without sharing class Elevated {
    public List<Account> read() {
        return [SELECT Id FROM Account LIMIT 1];
    }
}
