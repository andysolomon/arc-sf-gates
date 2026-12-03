public with sharing class LoopDml {
    public void save(List<Account> rows) {
        for (Account row : rows) {
            insert row;
        }
    }
}
