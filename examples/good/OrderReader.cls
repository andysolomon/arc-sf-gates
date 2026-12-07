public with sharing class OrderReader {
    public static List<Order> read(Id accountId) {
        return [
            SELECT Id
            FROM Order
            WHERE AccountId = :accountId
            WITH USER_MODE
            LIMIT 200
        ];
    }
}
